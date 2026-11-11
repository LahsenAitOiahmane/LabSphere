import { useEffect, useRef } from 'react';
import { animate, stagger } from 'animejs';
import gsap from 'gsap';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Boxes,
  Command,
  FileText,
  FlaskConical,
  Layers,
  Ruler,
  Search,
  ShieldCheck,
  Sparkles,
  Wrench,
  Zap,
} from 'lucide-react';
import { fr } from './i18n/fr';
import { ModuleIcon } from './ModuleIcon';
import {
  AnimatedNumber,
  Magnetic,
  Reveal,
  SpotlightCard,
  prefersReducedMotion,
  useSmoothScroll,
} from './motion';
import { StatusBadge } from './ui';

export function OverviewPage({
  onNavigate,
}: {
  onNavigate: (id: string) => void;
}) {
  const page = useRef<HTMLDivElement>(null);
  useSmoothScroll();

  useEffect(() => {
    if (!page.current || prefersReducedMotion()) return;
    const context = gsap.context(() => {
      gsap.fromTo(
        '.hero-kicker',
        { y: 14, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.7, ease: 'power3.out' },
      );
      gsap.fromTo(
        '.hero-line > span',
        { yPercent: 112, autoAlpha: 0 },
        {
          yPercent: 0,
          autoAlpha: 1,
          duration: 1.1,
          stagger: 0.09,
          delay: 0.12,
          ease: 'power4.out',
        },
      );
      gsap.fromTo(
        '.hero-copy, .hero-actions, .hero-metrics',
        { y: 22, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.8,
          stagger: 0.1,
          delay: 0.55,
          ease: 'power3.out',
        },
      );
      gsap.fromTo(
        '.hero-panel',
        { x: 28, autoAlpha: 0 },
        {
          x: 0,
          autoAlpha: 1,
          duration: 0.9,
          delay: 0.5,
          ease: 'power3.out',
        },
      );
    }, page.current);

    const ring = page.current.querySelector('.hero-ring');
    if (ring) {
      animate(ring, {
        rotate: 360,
        duration: 28_000,
        loop: true,
        ease: 'linear',
      });
    }
    const sparks = page.current.querySelectorAll('.hero-spark');
    if (sparks.length > 0) {
      animate(sparks, {
        translateY: [{ from: -10, to: 10 }],
        opacity: [{ from: 0.2, to: 0.85 }],
        alternate: true,
        loop: true,
        duration: 2600,
        delay: stagger(180),
        ease: 'inOutSine',
      });
    }
    return () => context.revert();
  }, []);

  return (
    <div className="overview" ref={page}>
      <section className="overview-hero" aria-labelledby="overview-title">
        <img className="hero-image" src="/media/lab-hero.jpg" alt="" />
        <div className="hero-scrim" aria-hidden="true" />
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-orbit" aria-hidden="true">
          <span className="hero-ring" />
          <span className="hero-ring hero-ring-two" />
          <span className="hero-spark hero-spark-one" />
          <span className="hero-spark hero-spark-two" />
          <span className="hero-spark hero-spark-three" />
        </div>

        <div className="hero-content">
          <p className="hero-kicker">
            <span className="pulse-dot" /> Plateforme de traçabilité · CAC-UCA
          </p>
          <h1 className="hero-title" id="overview-title">
            <span className="hero-line">
              <span>Chaque instrument.</span>
            </span>{' '}
            <span className="hero-line">
              <span>Chaque preuve.</span>
            </span>{' '}
            <span className="hero-line hero-line-accent">
              <span>Une seule sphère.</span>
            </span>
          </h1>
          <p className="hero-copy">
            Le registre vivant du Centre d’Analyses et de Caractérisation.
            Équipements, interventions, étalonnages et stocks reliés à la même
            chaîne de confiance — sans ressaisie et sans angle mort.
          </p>
          <div className="hero-actions">
            <Magnetic>
              <button
                className="button button-accent button-large"
                type="button"
                onClick={() => onNavigate('equipment')}
              >
                Ouvrir le registre <ArrowUpRight size={18} />
              </button>
            </Magnetic>
            <a className="button button-ghost button-large" href="#parcours">
              Explorer les modules <ArrowRight size={17} />
            </a>
          </div>
          <dl className="hero-metrics">
            <div>
              <dt>Modules métier</dt>
              <dd>
                <AnimatedNumber value={6} />
              </dd>
            </div>
            <div>
              <dt>APIs connectées</dt>
              <dd>
                <AnimatedNumber value={4} />
              </dd>
            </div>
            <div>
              <dt>Chaîne traçable</dt>
              <dd>
                <AnimatedNumber value={100} suffix="%" />
              </dd>
            </div>
          </dl>
        </div>

        <aside className="hero-panel" aria-label="Couverture des modules">
          <div className="hero-panel-head">
            <span>
              <Sparkles size={16} /> Dans cet espace
            </span>
            <small>Couverture</small>
          </div>
          <ul>
            {[
              ['equipment', 'Registre équipements', 'Connecté', 'success'],
              ['maintenance', 'Maintenance', 'Connecté', 'success'],
              ['calibration', 'Étalonnages & qualité', 'Connecté', 'success'],
              ['stock', 'Stocks & lots', 'Connecté', 'success'],
              ['document', 'Documents', 'Maquette', 'warning'],
              ['notification', 'Alertes', 'Maquette', 'warning'],
            ].map(([id, label, status, tone]) => (
              <li key={id}>
                <span className="hero-panel-icon">
                  <ModuleIcon name={id} size={17} />
                </span>
                <span>{label}</span>
                <StatusBadge tone={tone as 'success' | 'warning'}>
                  {status}
                </StatusBadge>
              </li>
            ))}
          </ul>
          <button
            className="hero-panel-action"
            type="button"
            onClick={() => onNavigate('maintenance')}
          >
            Voir les interventions du jour <ArrowRight size={15} />
          </button>
        </aside>

        <span className="hero-caption" aria-hidden="true">
          CAC-UCA · 2026
        </span>
      </section>

      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((copy) => (
            <span key={copy}>
              Registre équipements <i>◆</i> Maintenance <i>◆</i> Étalonnage
              signé <i>◆</i> Stock FEFO <i>◆</i> Non-conformités <i>◆</i>{' '}
              Traçabilité <i>◆</i> Preuves <i>◆</i>
            </span>
          ))}
        </div>
      </div>

      <section className="overview-section" id="parcours">
        <Reveal className="section-intro">
          <p className="eyebrow">
            UN POSTE DE PILOTAGE, PAS UN TABLEAU DE BORD
          </p>
          <h2>
            La preuve d’abord.
            <br />
            Le bruit ensuite.
          </h2>
          <p>
            Chaque écran répond à une question de laboratoire : que s’est-il
            passé, qui l’a décidé, et quelle trace reste-t-il ? Les animations
            servent la causalité, jamais le décor.
          </p>
        </Reveal>

        <div className="bento-grid">
          <Reveal className="bento-item bento-proof">
            <SpotlightCard className="bento-card bento-image-card">
              <img src="/media/lab-detail.jpg" alt="" />
              <div className="bento-image-scrim" aria-hidden="true" />
              <div className="bento-image-copy">
                <span className="bento-kicker">
                  <BadgeCheck size={16} /> Chaîne de preuve
                </span>
                <h3>Du geste au certificat.</h3>
                <p>
                  Une mesure, un opérateur, une décision qualité : chaque étape
                  laisse une empreinte consultable.
                </p>
                <ol className="mini-timeline">
                  <li>
                    <span>01</span> Déclaration
                  </li>
                  <li>
                    <span>02</span> Intervention
                  </li>
                  <li>
                    <span>03</span> Validation
                  </li>
                </ol>
              </div>
            </SpotlightCard>
          </Reveal>

          <Reveal className="bento-item" delay={0.05}>
            <SpotlightCard className="bento-card">
              <span className="bento-icon">
                <Wrench size={20} />
              </span>
              <p className="bento-kicker">Workflow guidé</p>
              <h3>Le statut raconte l’histoire.</h3>
              <p>
                Déclaration, prise en charge, résolution, validation : les
                transitions sont explicites et les rôles vérifiés côté serveur.
              </p>
              <div className="workflow-chips">
                <span>Déclarée</span>
                <i>→</i>
                <span>En cours</span>
                <i>→</i>
                <span>Validée</span>
              </div>
            </SpotlightCard>
          </Reveal>

          <Reveal className="bento-item" delay={0.1}>
            <SpotlightCard className="bento-card bento-signature">
              <span className="bento-icon">
                <Ruler size={20} />
              </span>
              <p className="bento-kicker">Étalonnage & qualité</p>
              <h3>Une décision signée, pas un tableur.</h3>
              <p>
                Tolérance, incertitude et conformité sont recalculées puis
                scellées par une empreinte SHA-256.
              </p>
              <code className="signature-hash">
                7f3c…a91e <span>SHA-256</span>
              </code>
            </SpotlightCard>
          </Reveal>

          <Reveal className="bento-item" delay={0.15}>
            <SpotlightCard className="bento-card">
              <span className="bento-icon">
                <Boxes size={20} />
              </span>
              <p className="bento-kicker">Stock FEFO</p>
              <h3>Le bon lot, avant la date.</h3>
              <p>
                Les sorties consomment d’abord le lot qui expire le plus tôt. Le
                ledger reste immuable, mouvement après mouvement.
              </p>
              <div className="stock-bars" aria-hidden="true">
                <span style={{ inlineSize: '84%' }} />
                <span style={{ inlineSize: '56%' }} />
                <span style={{ inlineSize: '31%' }} />
              </div>
            </SpotlightCard>
          </Reveal>

          <Reveal className="bento-item bento-search" delay={0.2}>
            <SpotlightCard className="bento-card">
              <span className="bento-icon">
                <Search size={20} />
              </span>
              <p className="bento-kicker">Recherche instantanée</p>
              <h3>Un raccourci vers le bon écran.</h3>
              <p>
                La palette de commandes retrouve un module ou une action en
                quelques lettres, au clavier.
              </p>
              <span className="key-combo">
                <kbd>⌘</kbd>
                <kbd>K</kbd>
                <em>Rechercher</em>
              </span>
            </SpotlightCard>
          </Reveal>
        </div>
      </section>

      <section className="overview-section module-section" id="modules">
        <Reveal className="section-intro section-intro-row">
          <div>
            <p className="eyebrow">LES SIX MODULES</p>
            <h2>Un parcours, six portes d’entrée.</h2>
          </div>
          <p>
            Chaque module partage la même grammaire visuelle et la même exigence
            de preuve. Ouvrez celui qui vous concerne.
          </p>
        </Reveal>
        <div className="module-grid">
          {fr.modules
            .filter((entry) => entry.id !== 'overview')
            .map((entry, index) => (
              <Reveal key={entry.id} delay={index * 0.04} as="article">
                <button
                  className="module-card"
                  type="button"
                  onClick={() => onNavigate(entry.id)}
                >
                  <span className="module-number" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="module-card-icon">
                    <ModuleIcon name={entry.id} size={24} strokeWidth={1.5} />
                  </span>
                  <h3>{entry.name}</h3>
                  <p>{entry.detail}</p>
                  <span className="module-card-link">
                    Ouvrir le module <ArrowRight size={15} />
                  </span>
                </button>
              </Reveal>
            ))}
        </div>
      </section>

      <section className="overview-section stack-section">
        <Reveal className="stack-panel">
          <div className="stack-copy">
            <p className="eyebrow">DES BRIQUES LIBRES, PAS DES PLACEHOLDERS</p>
            <h2>Le mouvement au service du sens.</h2>
            <p>
              Les animations sont produites avec des bibliothèques open source
              réellement installées : GSAP et ScrollTrigger pour les révélations
              maîtrisées, Anime.js pour les compteurs, Motion pour les
              transitions d’interface et Lenis pour le défilement éditorial.
            </p>
            <p className="stack-note">
              Les écrans métier restent volontairement sobres : pas de
              scroll-jacking ni de révélation séquentielle sur une table de
              travail.
            </p>
          </div>
          <ul className="stack-list" aria-label="Bibliothèques utilisées">
            <li>
              <Zap size={18} /> GSAP <small>ScrollTrigger</small>
            </li>
            <li>
              <Sparkles size={18} /> Anime.js <small>compteurs</small>
            </li>
            <li>
              <Layers size={18} /> Motion <small>interface</small>
            </li>
            <li>
              <ArrowRight size={18} /> Lenis <small>défilement</small>
            </li>
            <li>
              <ShieldCheck size={18} /> Lucide <small>icônes</small>
            </li>
            <li>
              <FlaskConical size={18} /> Satoshi <small>display</small>
            </li>
            <li>
              <FileText size={18} /> Unsplash <small>photographie</small>
            </li>
            <li>
              <Command size={18} /> Palette <small>clavier</small>
            </li>
          </ul>
        </Reveal>
      </section>

      <section className="overview-cta">
        <Reveal>
          <p className="eyebrow">PROCHAINE ÉTAPE</p>
          <h2>La prochaine preuve commence ici.</h2>
          <p>
            Ouvrez le registre, déclarez une intervention ou vérifiez un lot.
            Chaque action est tracée et reliée à votre périmètre.
          </p>
          <div className="hero-actions">
            <button
              className="button button-accent button-large"
              type="button"
              onClick={() => onNavigate('equipment')}
            >
              Entrer dans le registre <ArrowUpRight size={18} />
            </button>
            <button
              className="button button-ghost button-large"
              type="button"
              onClick={() => onNavigate('stock')}
            >
              Consulter les stocks <Boxes size={17} />
            </button>
          </div>
          <small className="overview-disclaimer">
            Documents et Alertes sont des maquettes explicitement fictives en
            attendant leurs contrats OpenAPI.
          </small>
        </Reveal>
      </section>
    </div>
  );
}
