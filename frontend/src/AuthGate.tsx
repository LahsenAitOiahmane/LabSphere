import { type ReactNode } from 'react';
import { KeyRound, LoaderCircle, Lock, LogIn, ShieldCheck } from 'lucide-react';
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
      <section
        className="auth-gate auth-gate-media"
        aria-labelledby="auth-title"
      >
        <div className="auth-media" aria-hidden="true">
          <img src="/media/lab-people.jpg" alt="" />
          <span>Accès sécurisé · CAC-UCA</span>
        </div>
        <div className="auth-body">
          <span className="auth-icon" aria-hidden="true">
            <Lock size={20} />
          </span>
          <h2 id="auth-title">Connexion requise</h2>
          <p>
            Connectez-vous avec votre compte LabSphere pour accéder au module{' '}
            {moduleName}. Vous ne verrez que les données de votre pôle et de
            votre rôle.
          </p>
          <button
            className="button button-primary"
            type="button"
            onClick={session.signIn}
          >
            <LogIn size={16} /> Se connecter à LabSphere
          </button>
          <ul className="auth-facts">
            <li>
              <ShieldCheck size={15} aria-hidden="true" /> Droits vérifiés par
              le serveur
            </li>
            <li>
              <KeyRound size={15} aria-hidden="true" /> Session conservée en
              mémoire uniquement
            </li>
          </ul>
        </div>
      </section>
    );
  }
  return <>{children(session.roles)}</>;
}
