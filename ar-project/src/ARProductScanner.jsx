import { useState, useRef, useEffect, useCallback } from 'react'
import './ARProductScanner.css'

// ── Step machine ──────────────────────────────────────────────
// 'idle'     → camera/gallery open, nothing captured yet
// 'captured' → image captured, ready to analyse
// 'loading'  → Claude API call in flight
// 'result'   → AI result received, show info + "Try On" button
// 'tryon'    → front camera open with product overlaid on customer

export default function ARProductScanner({ onClose }) {
  const [step, setStep]             = useState('idle')
  const [tab, setTab]               = useState('scan')      // 'scan' | 'gallery'
  const [capturedImg, setCapturedImg] = useState(null)      // dataURL of scanned product
  const [aiResult, setAiResult]     = useState(null)        // { name, category, price, description, emoji }
  const [aiError, setAiError]       = useState(null)
  const [tryonFilter, setTryonFilter] = useState('none')

  // camera refs
  const scanVideoRef  = useRef(null)
  const tryonVideoRef = useRef(null)
  const scanStreamRef  = useRef(null)
  const tryonStreamRef = useRef(null)
  const canvasRef     = useRef(null)
  const fileInputRef  = useRef(null)

  const [scanReady, setScanReady]   = useState(false)
  const [tryonReady, setTryonReady] = useState(false)
  const [scanError, setScanError]   = useState(null)

  // lock body scroll
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  // ── rear camera for scanning ───────────────────────────────
  useEffect(() => {
    if (tab !== 'scan' || step !== 'idle') return
    let alive = true
    setScanReady(false)
    setScanError(null)

    async function start() {
      try {
        // stop any previous stream first
        scanStreamRef.current?.getTracks().forEach(t => t.stop())
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 }, height: { ideal: 720 }
          }
        })
        if (!alive) { stream.getTracks().forEach(t => t.stop()); return }
        scanStreamRef.current = stream
        if (scanVideoRef.current) {
          scanVideoRef.current.srcObject = stream
          scanVideoRef.current.onloadedmetadata = () => {
            if (alive) {
              scanVideoRef.current.play().catch(() => {})
              setScanReady(true)
            }
          }
        }
      } catch (e) {
        if (alive) setScanError('Camera access denied. Please allow camera permissions.')
      }
    }
    start()
    return () => {
      alive = false
      scanStreamRef.current?.getTracks().forEach(t => t.stop())
    }
  }, [tab, step])

  // ── front camera for try-on ────────────────────────────────
  useEffect(() => {
    if (step !== 'tryon') return
    let alive = true
    setTryonReady(false)

    async function start() {
      try {
        scanStreamRef.current?.getTracks().forEach(t => t.stop())
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
        })
        if (!alive) { stream.getTracks().forEach(t => t.stop()); return }
        tryonStreamRef.current = stream
        if (tryonVideoRef.current) {
          tryonVideoRef.current.srcObject = stream
          tryonVideoRef.current.onloadedmetadata = () => {
            if (alive) {
              tryonVideoRef.current.play().catch(() => {})
              setTryonReady(true)
            }
          }
        }
      } catch {
        // fallback — still show overlay without camera
        setTryonReady(true)
      }
    }
    start()
    return () => {
      alive = false
      tryonStreamRef.current?.getTracks().forEach(t => t.stop())
    }
  }, [step])

  // ── capture from rear camera ───────────────────────────────
  function captureFromCamera() {
    const video = scanVideoRef.current
    if (!video || !scanReady) return
    const canvas = canvasRef.current
    canvas.width  = video.videoWidth  || 640
    canvas.height = video.videoHeight || 480
    canvas.getContext('2d').drawImage(video, 0, 0)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
    scanStreamRef.current?.getTracks().forEach(t => t.stop())
    setCapturedImg(dataUrl)
    setStep('captured')
  }

  // ── pick from gallery ──────────────────────────────────────
  function handleFileChange(e) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => {
      setCapturedImg(ev.target.result)
      setStep('captured')
    }
    reader.readAsDataURL(file)
  }

  // ── call Claude vision API ─────────────────────────────────
  const analyseWithAI = useCallback(async () => {
    if (!capturedImg) return
    setStep('loading')
    setAiError(null)

    // strip the data:image/jpeg;base64, prefix
    const base64 = capturedImg.split(',')[1]
    const mediaType = capturedImg.startsWith('data:image/png') ? 'image/png' : 'image/jpeg'

    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 400,
          messages: [{
            role: 'user',
            content: [
              {
                type: 'image',
                source: { type: 'base64', media_type: mediaType, data: base64 }
              },
              {
                type: 'text',
                text: `You are an AR product recognition system for an Indian small business app called bazaAR.
Analyse this product image and respond ONLY with a valid JSON object — no markdown, no extra text.

Format:
{
  "name": "product name (be specific, e.g. Kanchipuram Silk Saree)",
  "category": "one of: Clothing, Jewellery, Food, Home Decor, Accessories, Handicraft, Cosmetics, Other",
  "price": "estimated Indian market price range e.g. ₹500–₹1,200",
  "description": "one sentence describing the product for a customer",
  "emoji": "single most relevant emoji for this product",
  "wearable": true or false (true if this can be worn or held up on a person for AR try-on)
}`
              }
            ]
          }]
        })
      })

      const data = await res.json()

      if (data.error) throw new Error(data.error.message)

      const text = data.content?.find(b => b.type === 'text')?.text ?? ''
      // safely parse — strip any accidental markdown fences
      const clean = text.replace(/```json|```/g, '').trim()
      const parsed = JSON.parse(clean)
      setAiResult(parsed)
      setStep('result')
    } catch (err) {
      setAiError('AI analysis failed. Please try again.')
      setStep('captured')
    }
  }, [capturedImg])

  // auto-analyse once captured
  useEffect(() => {
    if (step === 'captured' && capturedImg) {
      analyseWithAI()
    }
  }, [step, capturedImg, analyseWithAI])

  // ── reset ──────────────────────────────────────────────────
  function reset() {
    tryonStreamRef.current?.getTracks().forEach(t => t.stop())
    scanStreamRef.current?.getTracks().forEach(t => t.stop())
    setCapturedImg(null)
    setAiResult(null)
    setAiError(null)
    setStep('idle')
    setScanReady(false)
    setTryonReady(false)
  }

  const FILTERS = [
    { id: 'none',    label: 'None',    css: 'none' },
    { id: 'warm',    label: 'Warm',    css: 'sepia(0.35) saturate(1.5) brightness(1.06)' },
    { id: 'cool',    label: 'Cool',    css: 'hue-rotate(20deg) saturate(0.85) brightness(1.05)' },
    { id: 'vivid',   label: 'Vivid',   css: 'saturate(1.9) contrast(1.12)' },
  ]

  // ─────────────────────────────────────────────────────────
  return (
    <div className="aps-backdrop" onClick={onClose}>
      <div className="aps-modal" onClick={e => e.stopPropagation()}>

        {/* HEADER */}
        <div className="aps-header">
          <span className="aps-title">
            {step === 'idle'     && 'Scan a Product'}
            {step === 'captured' && 'Scanning…'}
            {step === 'loading'  && 'AI Analysing…'}
            {step === 'result'   && 'Product Found'}
            {step === 'tryon'    && 'AR Try-On'}
          </span>
          <button className="aps-close" onClick={onClose}>✕</button>
        </div>

        {/* TABS — only on idle */}
        {step === 'idle' && (
          <div className="aps-tabs">
            <button className={`aps-tab ${tab === 'scan' ? 'aps-tab--on' : ''}`} onClick={() => setTab('scan')}>
              📷 Camera
            </button>
            <button className={`aps-tab ${tab === 'gallery' ? 'aps-tab--on' : ''}`} onClick={() => setTab('gallery')}>
              🖼️ Gallery
            </button>
          </div>
        )}

        {/* ── VIEWPORT ── */}
        <div className="aps-viewport">

          {/* IDLE — camera */}
          {step === 'idle' && tab === 'scan' && (
            <>
              {scanError
                ? <div className="aps-msg aps-msg--err">{scanError}</div>
                : <>
                    <video ref={scanVideoRef} autoPlay playsInline muted className="aps-video" />
                    {scanReady && (
                      <div className="aps-scan-ui">
                        <div className="aps-scan-box">
                          <span className="aps-sc tl"/><span className="aps-sc tr"/>
                          <span className="aps-sc bl"/><span className="aps-sc br"/>
                          <div className="aps-sweep"/>
                        </div>
                        <p className="aps-hint">Point at any product &amp; tap capture</p>
                      </div>
                    )}
                    {!scanReady && !scanError && <div className="aps-msg">Starting camera…</div>}
                  </>
              }
              <canvas ref={canvasRef} style={{ display: 'none' }} />
            </>
          )}

          {/* IDLE — gallery */}
          {step === 'idle' && tab === 'gallery' && (
            <div className="aps-drop" onClick={() => fileInputRef.current?.click()}>
              <span className="aps-drop-icon">🗂️</span>
              <p className="aps-drop-title">Tap to browse gallery</p>
              <p className="aps-drop-sub">JPG · PNG · WEBP</p>
              <input ref={fileInputRef} type="file" accept="image/*" style={{ display:'none' }} onChange={handleFileChange} />
            </div>
          )}

          {/* LOADING — show captured image + spinner */}
          {(step === 'loading' || step === 'captured') && capturedImg && (
            <div className="aps-captured-view">
              <img src={capturedImg} alt="captured product" className="aps-captured-img" />
              <div className="aps-ai-overlay">
                <div className="aps-spinner"/>
                <p>Claude AI is identifying your product…</p>
              </div>
            </div>
          )}

          {/* RESULT — product image + AR overlay */}
          {step === 'result' && capturedImg && aiResult && (
            <div className="aps-captured-view">
              <img src={capturedImg} alt="scanned product" className="aps-captured-img" />
              {/* AR brackets */}
              <span className="aps-arc tl"/><span className="aps-arc tr"/>
              <span className="aps-arc bl"/><span className="aps-arc br"/>
              <div className="aps-live-badge">● AR ACTIVE</div>
              {/* floating product tag */}
              <div className="aps-ar-tag">
                <span className="aps-ar-tag-emoji">{aiResult.emoji}</span>
                <div className="aps-ar-tag-info">
                  <p className="aps-ar-tag-name">{aiResult.name}</p>
                  <p className="aps-ar-tag-cat">{aiResult.category}</p>
                </div>
                <span className="aps-ar-tag-price">{aiResult.price}</span>
              </div>
            </div>
          )}

          {/* ERROR on result step */}
          {aiError && step === 'captured' && (
            <div className="aps-msg aps-msg--err">{aiError}</div>
          )}

          {/* TRY-ON — front camera + product overlay */}
          {step === 'tryon' && (
            <div className="aps-tryon-view">
              <video
                ref={tryonVideoRef}
                autoPlay playsInline muted
                className="aps-video aps-video--mirror"
                style={{ filter: FILTERS.find(f => f.id === tryonFilter)?.css ?? 'none' }}
              />
              {tryonReady && capturedImg && (
                <div className="aps-product-overlay">
                  <img
                    src={capturedImg}
                    alt="product overlay"
                    className="aps-overlay-img"
                  />
                </div>
              )}
              {tryonReady && (
                <>
                  <span className="aps-arc tl"/><span className="aps-arc tr"/>
                  <span className="aps-arc bl"/><span className="aps-arc br"/>
                  <div className="aps-live-badge">● LIVE TRY-ON</div>
                  {aiResult && (
                    <div className="aps-tryon-tag">
                      {aiResult.emoji} {aiResult.name} · {aiResult.price}
                    </div>
                  )}
                </>
              )}
              {!tryonReady && <div className="aps-msg">Starting front camera…</div>}
            </div>
          )}

        </div>

        {/* AI INFO CARD — shown on result step */}
        {step === 'result' && aiResult && (
          <div className="aps-info-card">
            <div className="aps-info-left">
              <span className="aps-info-emoji">{aiResult.emoji}</span>
              <div>
                <p className="aps-info-name">{aiResult.name}</p>
                <p className="aps-info-desc">{aiResult.description}</p>
              </div>
            </div>
            <div className="aps-info-right">
              <p className="aps-info-price">{aiResult.price}</p>
              <span className="aps-info-badge">AI Identified</span>
            </div>
          </div>
        )}

        {/* TRY-ON FILTERS */}
        {step === 'tryon' && (
          <div className="aps-filter-bar">
            {FILTERS.map(f => (
              <button
                key={f.id}
                className={`aps-filter-btn ${tryonFilter === f.id ? 'aps-filter-btn--on' : ''}`}
                onClick={() => setTryonFilter(f.id)}
              >{f.label}</button>
            ))}
          </div>
        )}

        {/* ACTIONS */}
        <div className="aps-actions">
          {step === 'idle' && tab === 'scan' && scanReady && (
            <button className="aps-shutter" onClick={captureFromCamera}>
              <span className="aps-shutter-inner"/>
            </button>
          )}
          {step === 'idle' && tab === 'gallery' && (
            <button className="aps-btn-primary" onClick={() => fileInputRef.current?.click()}>
              Choose from Gallery
            </button>
          )}
          {step === 'result' && aiResult && (
            <div className="aps-result-actions">
              {aiResult.wearable && (
                <button className="aps-btn-primary" onClick={() => setStep('tryon')}>
                  Try On Yourself →
                </button>
              )}
              <button className="aps-btn-ghost" onClick={reset}>Scan Another</button>
            </div>
          )}
          {step === 'tryon' && (
            <button className="aps-btn-ghost" onClick={reset}>← Back</button>
          )}
          {(step === 'loading' || step === 'captured') && (
            <button className="aps-btn-ghost" onClick={reset}>Cancel</button>
          )}
        </div>

      </div>
    </div>
  )
}