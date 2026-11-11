import { type ReactNode } from 'react';
import { KeyRound, LoaderCircle, LogIn, ShieldCheck } from 'lucide-react';
import { useSession } from './useSession';
import { ProblemPanel } from './ui';

export function AuthGate({
  moduleName,
  children,
}: {
  moduleName: string;
  children: (roles: string[]) => ReactNode;
}) {
  const session = useSession();
  if (session.status === 'loading') {
    return (
      <section className="auth-loading" aria-busy="true" aria-live="polite">
        <LoaderCircle className="spin" size={24} />
        <div>
          <strong>Vérification de la session sécurisée…</strong>
          <p>Connexion à Keycloak et préparation de votre périmètre.</p>
        </div>
      </section>
    );
  }
  if (session.status === 'error') {
    return (
      <ProblemPanel
        error={new Error(session.error)}
        title="Connexion indisponible"
        onRetry={session.retry}
      />
    );
  }
  if (session.status === 'anonymous') {
    return (
      <section className="auth-gate">
        <div className="auth-copy">
          <p className="eyebrow">ACCÈS SÉCURISÉ · KEYCLOAK</p>
          <h2>Le registre {moduleName.toLowerCase()} vous attend.</h2>
          <p>
            Connectez-vous avec votre compte LabSphere pour consulter les
            données de votre pôle. Les droits sont vérifiés côté serveur, pas
            seulement dans l’interface.
          </p>
          <div className="auth-points">
            <span>
              <ShieldCheck size={18} /> Rôles et pôles appliqués par l’API
            </span>
            <span>
              <KeyRound size={18} /> Jeton conservé en mémoire uniquement
            </span>
          </div>
          <button
            className="button button-primary button-large"
            type="button"
            onClick={session.signIn}
          >
            <LogIn size={18} /> Se connecter à LabSphere
          </button>
          <small>
            Aucune donnée métier n’est affichée avant l’authentification.
          </small>
        </div>
        <div className="auth-visual" aria-hidden="true">
          <img src="/media/lab-people.jpg" alt="" />
          <div className="auth-visual-card">
            <span className="pulse-dot" />
            <div>
              <strong>Session vérifiée</strong>
              <small>Chiffrement en transit · OIDC PKCE</small>
            </div>
          </div>
          <span className="auth-visual-caption">
            CAC-UCA · ESPACE LABORATOIRE
          </span>
        </div>
      </section>
    );
  }
  return <>{children(session.roles)}</>;
}
