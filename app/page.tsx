import type { Metadata } from "next";
import Link from "next/link";
import { Camera, ChartNoAxesColumn, Check, ChefHat, Database, FlaskConical, ScanBarcode, ScanSearch, ShieldCheck } from "lucide-react";
import { COACH, coachWhatsAppLink } from "@/lib/coach";

export const metadata: Metadata = {
  title: "Macrolens · Compteur de calories & macros en photo",
  description:
    "Prends ton repas en photo, Macrolens estime les calories et les macros. Données Ciqual officielles, scan de code-barres, journal et programmes. Gratuit, sans pub.",
  openGraph: {
    title: "Macrolens · Compteur de calories & macros en photo",
    description:
      "Photographie ton repas, obtiens les calories et macros en un instant. Données françaises Ciqual, gratuit et sans pub.",
    type: "website",
    locale: "fr_FR",
  },
};

export default function LandingPage() {
  return (
    <main className="lp">
      {/* Si l'app est lancée en mode installé (PWA), aller directement au tracker. */}
      <script
        dangerouslySetInnerHTML={{
          __html:
            "try{if(window.matchMedia('(display-mode: standalone)').matches||window.matchMedia('(display-mode: fullscreen)').matches||window.navigator.standalone){location.replace('/app');}}catch(e){}",
        }}
      />
      {/* En-tête */}
      <div className="lp-top"><div className="lp-in">
      <header className="lp-nav">
        <div className="lp-logo"><img src="/logo-mark.svg" alt="" width={38} height={38} />Macrolens</div>
        <Link href="/app" className="lp-btn lp-btn-ghost">
          Ouvrir l&apos;app
        </Link>
      </header>

      {/* Hero */}
      <section className="lp-hero">
        <div className="lp-hero-copy">
          <h1>Ton repas en photo, tes calories en un instant.</h1>
          <p className="lp-sub">
            Macrolens estime les calories et les macronutriments de tes repas à
            partir d&apos;une simple photo. Données officielles{" "}
            <strong>Ciqual (ANSES)</strong>, scan de code-barres, journal et
            programmes adaptés à tes objectifs.
          </p>
          <div className="lp-cta-row">
            <Link href="/app" className="lp-btn lp-btn-primary">
              Essayer dans le navigateur
            </Link>
            <a href="#comment" className="lp-btn lp-btn-ghost">
              Comment ça marche
            </a>
          </div>
          <ul className="lp-badges">
            {["Données Ciqual officielles", "Sources scientifiques citées", "Sans publicité", "Tes données t'appartiennent", "Gratuit"].map(t => (
              <li key={t}><Check size={18} strokeWidth={3} className="ic" aria-hidden="true" />{t}</li>
            ))}
          </ul>
        </div>

        {/* Mockup téléphone : démo photo → calories */}
        <div className="lp-hero-visual" aria-hidden>
          <div className="lp-phone">
            <div className="lp-photo"><Bowl /></div>
            <div className="lp-shot">
              <div className="lp-shot-title"><strong>Bowl poulet &amp; quinoa</strong><b>642 <small>kcal</small></b></div>
              {[["Protéines", 48, 60, "prot"], ["Glucides", 63, 78, "carb"], ["Lipides", 19, 24, "fat"], ["Fibres", 9, 36, "fib"]].map(([n, g, w, c]) => (
                <div className="lp-shot-row" key={n}><span>{n}</span><i><i style={{ width: `${w}%`, background: `var(--ml-${c})` }} /></i><span>{g} g</span></div>
              ))}
            </div>
          </div>
        </div>
      </section>
      </div></div>

      <div className="lp-in">
      {/* Comment ça marche */}
      <section id="comment" className="lp-section">
        <h2 className="lp-h2">En 3 étapes</h2>
        <div className="lp-steps">
          <div className="lp-step">
            <Camera size={34} className="ic" aria-hidden="true" />
            <h3>Prends la photo</h3>
            <p>
              Photographie ton assiette (ou scanne un code-barres, ou décris ton
              repas). Aucune saisie fastidieuse.
            </p>
          </div>
          <div className="lp-step">
            <ScanSearch size={34} className="ic" aria-hidden="true" />
            <h3>Macrolens analyse</h3>
            <p>
              L&apos;app estime calories, protéines, glucides, lipides et
              fibres, et te laisse ajuster les quantités.
            </p>
          </div>
          <div className="lp-step">
            <ChartNoAxesColumn size={34} className="ic" aria-hidden="true" />
            <h3>Suis tes progrès</h3>
            <p>
              Journal, objectifs, poids, IMC et séries quotidiennes pour garder
              le cap sans effort.
            </p>
          </div>
        </div>
      </section>

      {/* Bénéfices */}
      <section className="lp-section">
        <h2 className="lp-h2">Pourquoi Macrolens</h2>
        <div className="lp-features">
          <div className="lp-feature">
            <Camera size={28} className="ic" aria-hidden="true" />
            <h3>Photo, calories, macros</h3>
            <p>
              La reconnaissance de repas te fait gagner un temps fou. C&apos;est
              l&apos;une des seules apps françaises à l&apos;offrir gratuitement.
            </p>
          </div>
          <div className="lp-feature">
            <Database size={28} className="ic" aria-hidden="true" />
            <h3>Données officielles</h3>
            <p>
              Base <strong>Ciqual (ANSES)</strong> et Open Food Facts : des
              valeurs fiables et pensées pour le public français.
            </p>
          </div>
          <div className="lp-feature">
            <FlaskConical size={28} className="ic" aria-hidden="true" />
            <h3>Fondé sur la science</h3>
            <p>
              Besoins calculés avec des formules validées (Mifflin-St Jeor,
              Katch-McArdle), protéines par kg, fibres et micronutriments.
              Chaque recommandation cite ses <strong>sources scientifiques</strong>{" "}
              directement dans l&apos;app.
            </p>
          </div>
          <div className="lp-feature">
            <ChefHat size={28} className="ic" aria-hidden="true" />
            <h3>Programmes &amp; recettes</h3>
            <p>
              Des programmes adaptés à ta cible calorique, avec recettes,
              portions ajustées et jeûne intermittent.
            </p>
          </div>
          <div className="lp-feature">
            <ScanBarcode size={28} className="ic" aria-hidden="true" />
            <h3>Code-barres</h3>
            <p>
              Scanne un produit et récupère Nutri-Score, NOVA et composition en
              une seconde.
            </p>
          </div>
          <div className="lp-feature">
            <ShieldCheck size={28} className="ic" aria-hidden="true" />
            <h3>Respect de tes données</h3>
            <p>
              Aucune publicité, aucun pistage. Tes données restent sous ton
              contrôle et ne sont jamais vendues.
            </p>
          </div>
        </div>
      </section>

      {/* Le coach derrière l'app */}
      <section className="lp-section" aria-labelledby="lp-coach-title">
        <div className="lp-coach-card">
          <div className="lp-coach-mark" aria-hidden>
            LC
          </div>
          <div className="lp-coach-copy">
            <h2 id="lp-coach-title">Créée par Lilian Cattani, coach sportif</h2>
            <p>
              Macrolens est développée par Lilian Cattani, diplômé d&apos;une licence STAPS
              Entraînement sportif (Université de Toulon) et titulaire de la carte
              professionnelle d&apos;éducateur sportif.
            </p>
            <p>
              Ses programmes de musculation et de nutrition (prise de masse, sèche, remise
              en forme, préparation physique aux sports de combat) utilisent les mêmes
              calculs que l&apos;app : il suffit de choisir ton programme dans ton profil.
              Coaching en salle autour de Hyères et Toulon, ou en visio.
            </p>
            <div className="lp-cta-row">
              <a
                className="lp-btn lp-btn-primary"
                href={coachWhatsAppLink("Bonjour Lilian, j'ai découvert Macrolens et j'aimerais en savoir plus sur votre coaching.")}
                target="_blank"
                rel="noopener noreferrer"
              >
                Parler de mon objectif sur WhatsApp
              </a>
              {COACH.siteUrl && (
                <a className="lp-btn lp-btn-ghost" href={COACH.siteUrl} target="_blank" rel="noopener noreferrer">
                  Voir ses programmes
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Appel à l'action final */}
      </div>

      <section className="lp-final"><div className="lp-in">
        <h2>Prêt à essayer ?</h2>
        <p>
          Commence gratuitement, directement dans ton navigateur. Rien à
          installer.
        </p>
        <Link href="/app" className="lp-btn lp-btn-primary">
          Lancer Macrolens
        </Link>
      </div></section>

      {/* Pied de page */}
      <footer className="lp-in"><div className="lp-footer">
        <div className="lp-logo"><img src="/logo-mark.svg" alt="" width={30} height={30} />Macrolens</div>
        <nav className="lp-footer-links">
          <Link href="/app">Application</Link>
          <Link href="/confidentialite">Confidentialité</Link>
          <Link href="/mentions-legales">Mentions légales</Link>
          <a href="mailto:contact.macrolens@gmail.com">Contact</a>
        </nav>
        <p className="lp-footer-copy">
          © {new Date().getFullYear()} Macrolens · Conçu en France
        </p>
      </div></footer>
    </main>
  );
}

// Bol vu du dessus, cadré par le viseur : l'image de la démo photo.
function Bowl() {
  const quinoa = Array.from({ length: 90 }, (_, i) => {
    const a = i * 2.399, r = 7.6 * Math.sqrt(i);
    return [Math.round(108 + r * Math.cos(a)), Math.round(128 + r * Math.sin(a))];
  });
  return (
    <svg viewBox="0 0 310 300" preserveAspectRatio="xMidYMid slice">
      <defs><clipPath id="bowl"><circle cx="155" cy="150" r="102" /></clipPath></defs>
      <path d="M0 0h310v300H0z" fill="#d9c7a4" />
      <path d="M0 62h310M0 140h310M0 222h310" stroke="#c9b489" strokeWidth="2" />
      <circle cx="163" cy="162" r="118" fill="#a88f62" opacity=".55" />
      <circle cx="155" cy="150" r="118" fill="#fbfaf5" />
      <circle cx="155" cy="150" r="102" fill="#e4e0d2" />
      <g clipPath="url(#bowl)">
        <path d="M0 0h310v300H0z" fill="#3f7d34" />
        <path d="M40 30h122l-6 124-116 60z" fill="#e9d29a" />
        {quinoa.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.4" fill={i % 3 ? "#f6e6bb" : "#cfae69"} />)}
        <path d="M155 154L300 60v170z" fill="#58963f" />
        <path d="M168 142q30-52 84-46-8 50-62 62zM176 176q44-22 78 6-34 30-74 14z" fill="#7dbb52" />
        <path d="M176 144q34-28 66-42M186 180q32-4 60 4" stroke="#b9df8d" strokeWidth="3" fill="none" />
        <path d="M155 154l-100 58 60 60 110-10z" fill="#8d4f22" />
        <g fill="#e2a457" stroke="#b36a2c" strokeWidth="3">
          <rect x="84" y="196" width="104" height="25" rx="12" transform="rotate(-14 136 208)" />
          <rect x="94" y="220" width="104" height="25" rx="12" transform="rotate(-14 146 232)" />
          <rect x="112" y="170" width="92" height="24" rx="12" transform="rotate(-14 158 182)" />
        </g>
        <g fill="#d8432f"><circle cx="212" cy="214" r="17" /><circle cx="240" cy="196" r="15" /><circle cx="150" cy="78" r="16" /><circle cx="180" cy="92" r="14" /></g>
        <g fill="#f6b3a4"><circle cx="207" cy="208" r="5" /><circle cx="235" cy="191" r="4" /><circle cx="145" cy="73" r="5" /><circle cx="176" cy="88" r="4" /></g>
      </g>
      <path d="M22 62V34a12 12 0 0112-12h28M248 22h28a12 12 0 0112 12v28M288 214v28a12 12 0 01-12 12h-28M62 254H34a12 12 0 01-12-12v-28" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}
