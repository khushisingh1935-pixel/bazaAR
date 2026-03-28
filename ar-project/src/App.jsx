import { useState, useEffect, useRef } from 'react'
import './App.css'
import ARProductScanner from './ARProductScanner'

const features = [
  {
    icon: '👗',
    title: 'Virtual Try-On',
    desc: 'Customers try sarees, jewellery, and outfits through AR before buying — no fitting room needed.',
    tag: 'Fashion & Textiles',
  },
  {
    icon: '🪧',
    title: 'AR Business Card',
    desc: 'Tap your phone on a stall board and instantly see your menu, prices, and reviews in augmented reality.',
    tag: 'Street Vendors',
  },
  {
    icon: '🛍️',
    title: 'Digital Storefront',
    desc: 'Home bakers and craft sellers get a 3D AR shelf — customers browse your full catalogue from their phone.',
    tag: 'Home Businesses',
  },
  {
    icon: '📊',
    title: 'Live Analytics',
    desc: 'See which products customers interact with most through the AR lens — data-driven decisions for small businesses.',
    tag: 'Insights',
  },
]

const stats = [
  { value: '63M+', label: 'MSMEs in India' },
  { value: '250M+', label: 'AR users in India' },
  { value: '3×', label: 'higher purchase intent with AR' },
  { value: '₹0', label: 'setup cost for vendors' },
]

const howItWorks = [
  { step: '01', title: 'Vendor scans their product', desc: 'A quick scan creates an AR-ready asset of the product instantly.' },
  { step: '02', title: 'AR lens goes live', desc: 'bazaAR deploys it as a live AR lens — no app download needed for the customer.' },
  { step: '03', title: 'Customer tries before buying', desc: 'Customers point their phone at themselves and try the product in real life via AR.' },
  { step: '04', title: 'Vendor gets insights', desc: 'The vendor dashboard shows engagement, try-on counts, and conversions in real time.' },
]

const AR_OVERLAYS = [
  { id: 'sunglasses', label: 'Sunglasses', emoji: '🕶️', style: { top: '33%', left: '50%', transform: 'translate(-50%, -50%)', fontSize: '3rem' } },
  { id: 'crown',      label: 'Crown',      emoji: '👑', style: { top: '12%', left: '50%', transform: 'translate(-50%, -50%)', fontSize: '2.6rem' } },
  { id: 'necklace',   label: 'Necklace',   emoji: '📿', style: { top: '57%', left: '50%', transform: 'translate(-50%, -50%)', fontSize: '2.4rem' } },
  { id: 'bindi',      label: 'Bindi',      emoji: '🔴', style: { top: '29%', left: '50%', transform: 'translate(-50%, -50%)', fontSize: '0.9rem' } },
  { id: 'earL',       label: 'Earrings',   emoji: '💎', style: { top: '38%', left: '17%', transform: 'translate(-50%, -50%)', fontSize: '1.5rem' } },
  { id: 'earR',       label: '',           emoji: '💎', style: { top: '38%', left: '83%', transform: 'translate(-50%, -50%)', fontSize: '1.5rem' } },
]

const AR_FILTERS = [
  { id: 'none',    label: 'None',    css: 'none' },
  { id: 'warm',    label: 'Warm',    css: 'sepia(0.35) saturate(1.5) brightness(1.06)' },
  { id: 'cool',    label: 'Cool',    css: 'hue-rotate(20deg) saturate(0.85) brightness(1.05)' },
  { id: 'vintage', label: 'Vintage', css: 'sepia(0.55) contrast(0.88) brightness(0.95)' },
  { id: 'vivid',   label: 'Vivid',   css: 'saturate(1.9) contrast(1.12)' },
]

const AR_TOGGLE_ITEMS = AR_OVERLAYS.filter(o => o.label !== '')

function ARModal({ onClose }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [activeOverlays, setActiveOverlays] = useState(['sunglasses'])
  const [activeFilter, setActiveFilter] = useState('none')
  const [cameraReady, setCameraReady] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        })
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.onloadedmetadata = () => setCameraReady(true)
        }
      } catch {
        setError('Camera access denied. Please allow camera permissions and try again.')
      }
    }
    startCamera()
    return () => streamRef.current?.getTracks().forEach(t => t.stop())
  }, [])

  const toggleOverlay = (id) => {
    if (id === 'earL') {
      setActiveOverlays(prev =>
        prev.includes('earL')
          ? prev.filter(i => i !== 'earL' && i !== 'earR')
          : [...prev, 'earL', 'earR']
      )
      return
    }
    setActiveOverlays(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    )
  }

  const currentFilter = AR_FILTERS.find(f => f.id === activeFilter)?.css ?? 'none'

  return (
    <div className="ar-backdrop" onClick={onClose}>
      <div className="ar-modal" onClick={e => e.stopPropagation()}>
        <div className="ar-modal__header">
          <span className="ar-modal__title">bazaAR Try-On</span>
          <button className="ar-close-btn" onClick={onClose}>✕</button>
        </div>
        <div className="ar-viewport">
          {error
            ? <div className="ar-error">{error}</div>
            : <>
                <video
                  ref={videoRef}
                  autoPlay playsInline muted
                  className="ar-video"
                  style={{ filter: currentFilter }}
                />
                {cameraReady && (
                  <div className="ar-overlay-layer">
                    {AR_OVERLAYS
                      .filter(o => activeOverlays.includes(o.id))
                      .map(o => (
                        <span key={o.id} className="ar-emoji" style={o.style}>{o.emoji}</span>
                      ))
                    }
                    <span className="sc-corner tl" />
                    <span className="sc-corner tr" />
                    <span className="sc-corner bl" />
                    <span className="sc-corner br" />
                    <div className="ar-live-badge">● LIVE</div>
                  </div>
                )}
                {!cameraReady && !error && (
                  <div className="ar-loading">Starting camera…</div>
                )}
              </>
          }
        </div>
        <div className="ar-controls">
          <p className="ar-ctrl-label">Try on accessories</p>
          <div className="ar-toggle-row">
            {AR_TOGGLE_ITEMS.map(item => (
              <button
                key={item.id}
                className={`ar-toggle ${activeOverlays.includes(item.id) ? 'ar-toggle--on' : ''}`}
                onClick={() => toggleOverlay(item.id)}
              >
                <span>{item.emoji}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          <p className="ar-ctrl-label" style={{ marginTop: '1rem' }}>Colour filter</p>
          <div className="ar-filter-row">
            {AR_FILTERS.map(f => (
              <button
                key={f.id}
                className={`ar-filter ${activeFilter === f.id ? 'ar-filter--on' : ''}`}
                onClick={() => setActiveFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [activeFeature, setActiveFeature] = useState(0)
  const [scrolled, setScrolled]           = useState(false)
  const [arOpen, setArOpen]               = useState(false)
  const [scanOpen, setScanOpen]           = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const t = setInterval(() => setActiveFeature(p => (p + 1) % features.length), 3000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    document.body.style.overflow = arOpen || scanOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [arOpen, scanOpen])

  return (
    <div className="app">
      {arOpen && <ARModal onClose={() => setArOpen(false)} />}
      {scanOpen && <ARProductScanner onClose={() => setScanOpen(false)} />}

      {/* NAV */}
      <nav className={`nav ${scrolled ? 'nav--scrolled' : ''}`}>
        <div className="nav__logo">baza<span>AR</span></div>
        <div className="nav__links">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#impact">Impact</a>
        </div>
        <button className="nav__cta" onClick={() => setArOpen(true)}>Try AR Now</button>
      </nav>

      {/* HERO */}
      <section className="hero">
        <div className="hero__bg-text" aria-hidden="true">AR</div>
        <div className="hero__content">
          <span className="hero__eyebrow">AR for Small Business</span>
          <h1 className="hero__headline">
            Every street vendor.<br />
            Every home baker.<br />
            <em>Now in AR.</em>
          </h1>
          <p className="hero__sub">
            bazaAR brings AI-powered Augmented Reality to India's 63 million small businesses —
            virtual try-ons, AR storefronts, and digital business cards.
          </p>
          <div className="hero__actions">
            <button className="btn btn--primary" onClick={() => setArOpen(true)}>Try AR Now</button>
            <button className="btn btn--ghost" onClick={() => setScanOpen(true)}>Scan a Product</button>
          </div>
        </div>

        <div className="hero__visual">
          <div className="phone-mockup">
            <div className="phone-screen">
              <div className="ar-overlay-demo">
                <div className="ar-scan-line" />
                <div className="ar-corner tl" />
                <div className="ar-corner tr" />
                <div className="ar-corner bl" />
                <div className="ar-corner br" />
                <div className="ar-product-tag">
                  <span className="ar-product-name">Kanchipuram Saree</span>
                  <span className="ar-product-price">₹4,200</span>
                </div>
                <div className="ar-badge-try">Trying on you →</div>
              </div>
              <div className="phone-ui-bar">
                <div className="snap-dot" />
                <div className="snap-shutter" />
                <div className="snap-dot" />
              </div>
            </div>
          </div>
          <div className="floating-stat fs1"><strong>2.3K</strong><span>try-ons today</span></div>
          <div className="floating-stat fs2"><strong>↑ 89%</strong><span>purchase intent</span></div>
        </div>
      </section>

      {/* STATS */}
      <section className="stats-bar">
        {stats.map((s, i) => (
          <div className="stat-item" key={i}>
            <span className="stat-value">{s.value}</span>
            <span className="stat-label">{s.label}</span>
          </div>
        ))}
      </section>

      {/* FEATURES */}
      <section className="section features" id="features">
        <div className="section__header">
          <span className="section__tag">What bazaAR does</span>
          <h2>AR tools built for<br />the real Indian bazaar</h2>
        </div>
        <div className="features__grid">
          <div className="features__list">
            {features.map((f, i) => (
              <div
                key={i}
                className={`feature-card ${activeFeature === i ? 'feature-card--active' : ''}`}
                onClick={() => setActiveFeature(i)}
              >
                <span className="feature-card__icon">{f.icon}</span>
                <div>
                  <h3 className="feature-card__title">{f.title}</h3>
                  <p className="feature-card__desc">{f.desc}</p>
                </div>
                <span className="feature-card__tag">{f.tag}</span>
              </div>
            ))}
          </div>
          <div className="features__preview">
            <div className="preview-window">
              <div className="preview-topbar"><span /><span /><span /></div>
              <div className="preview-content">
                <span className="preview-icon">{features[activeFeature].icon}</span>
                <h3>{features[activeFeature].title}</h3>
                <p>{features[activeFeature].desc}</p>
                <div className="preview-chip">{features[activeFeature].tag}</div>
                <button
                  className="btn btn--primary"
                  style={{ marginTop: '1rem', fontSize: '0.82rem', padding: '0.6rem 1.3rem' }}
                  onClick={() => setArOpen(true)}
                >
                  Try This in AR →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="section how-it-works" id="how">
        <div className="section__header">
          <span className="section__tag">Simple as scanning a QR code</span>
          <h2>From street stall to<br />AR storefront in minutes</h2>
        </div>
        <div className="steps">
          {howItWorks.map((s, i) => (
            <div className="step" key={i}>
              <div className="step__num">{s.step}</div>
              <div className="step__body">
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </div>
              {i < howItWorks.length - 1 && <div className="step__connector" aria-hidden="true" />}
            </div>
          ))}
        </div>
      </section>

      {/* IMPACT */}
      <section className="section impact" id="impact">
        <div className="impact__inner">
          <div className="section__header section__header--light">
            <span className="section__tag section__tag--light">Why this matters</span>
            <h2>India's MSMEs deserve<br />digital superpowers</h2>
          </div>
          <div className="impact__cards">
            <div className="impact-card">
              <h3>Before bazaAR</h3>
              <ul>
                <li>Customers can't visualise products</li>
                <li>Vendors spend hours explaining</li>
                <li>No digital presence or analytics</li>
                <li>High return rates on apparel</li>
              </ul>
            </div>
            <div className="impact-card impact-card--accent">
              <h3>After bazaAR</h3>
              <ul>
                <li>Try before you buy — in AR</li>
                <li>AR business card does the talking</li>
                <li>Real-time engagement dashboard</li>
                <li>Confident purchases, fewer returns</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="footer">
        <div className="footer__logo">baza<span>AR</span></div>
        <p>Augmented Reality for every small business in India</p>
      </footer>
    </div>
  )
}