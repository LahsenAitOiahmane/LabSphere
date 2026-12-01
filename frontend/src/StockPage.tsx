import { useState } from 'react';
import {
  Boxes,
  CalendarClock,
  PackageCheck,
  PackageMinus,
  PackagePlus,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { AuthGate } from './AuthGate';
import {
  adjustStock,
  consumeStock,
  expiringLots,
  getProduct,
  listProducts,
  productLots,
  productMovements,
  receiveStock,
  type Lot,
  type Movement,
  type Page,
  type Product,
  type ProductQuery,
  type ProductType,
} from './stockApi';
import { useApiQuery } from './useApiQuery';
import {
  DataTable,
  Drawer,
  EmptyState,
  Field,
  InlineNotice,
  MetricCard,
  PageHeader,
  Pagination,
  ProblemPanel,
  ProgressBar,
  SkeletonTable,
  StatusBadge,
  Tabs,
  Toolbar,
  formatDate,
  formatDateTime,
  formatNumber,
  formatPerson,
  toneForLevel,
} from './ui';

import { t } from './i18n';
const typeLabels: Record<ProductType, string> = {
  CHIMIQUE: t('Chimique'),
  CONSOMMABLE: t('Consommable'),
  PIECE_DETACHEE: t('Pièce détachée'),
};

const levelLabels = {
  NORMAL: t('Normal'),
  FAIBLE: t('Faible'),
  CRITIQUE: t('Critique'),
};

const initialFilters: ProductQuery = {
  q: '',
  type: '',
  belowMinimum: false,
  page: 1,
  size: 20,
};

export function StockPage() {
  return (
    <div className="page">
      <PageHeader
        eyebrow={t('MODULE · STOCKS')}
        title={t('Stocks')}
        description={t(
          'Suivre les produits, les lots et le ledger immuable des entrées, sorties et ajustements.',
        )}
        icon={Boxes}
        meta={
          <>
            <StatusBadge tone="success">{t('Allocation FEFO')}</StatusBadge>
            <span className="page-meta-item">
              <CalendarClock size={14} /> {t('Péremptions surveillées')}
            </span>
          </>
        }
      />
      <AuthGate moduleName={t('Stocks')}>
        {(roles) => <StockWorkspace roles={roles} />}
      </AuthGate>
    </div>
  );
}

function StockWorkspace({ roles }: { roles: string[] }) {
  const [tab, setTab] = useState('catalogue');
  return (
    <section className="module-workspace">
      <Tabs
        label={t('Vues du module stocks')}
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'catalogue', label: t('Catalogue') },
          { id: 'expiring', label: t('Lots à échéance') },
        ]}
      />
      {tab === 'catalogue' ? (
        <ProductsPanel roles={roles} />
      ) : (
        <ExpiringPanel />
      )}
    </section>
  );
}

function ProductsPanel({ roles }: { roles: string[] }) {
  const [filters, setFilters] = useState<ProductQuery>(initialFilters);
  const [draft, setDraft] = useState<ProductQuery>(initialFilters);
  const [selected, setSelected] = useState<number | null>(null);
  const result = useApiQuery<Page<Product>>(
    `products:${JSON.stringify(filters)}`,
    (signal) => listProducts(filters, signal),
  );
  const expiring = useApiQuery('expiring:30', (signal) =>
    expiringLots(30, signal),
  );
  const items = result.status === 'ready' ? result.data.items : [];
  const low = items.filter((item) => item.level !== 'NORMAL').length;

  return (
    <>
      <div className="metrics-grid">
        <MetricCard
          label={t('Produits actifs')}
          value={
            result.status === 'ready' ? formatNumber(result.data.total) : '—'
          }
          detail={t('Catalogue du laboratoire')}
          icon={Boxes}
          tone="info"
        />
        <MetricCard
          label={t('Sous le minimum')}
          value={result.status === 'ready' ? low : '—'}
          detail={t('Sur cette page')}
          icon={SlidersHorizontal}
          tone="warning"
        />
        <MetricCard
          label={t('Lots à échéance')}
          value={
            expiring.status === 'ready'
              ? formatNumber(expiring.data.length)
              : '—'
          }
          detail={t('Sous 30 jours ou périmés')}
          icon={CalendarClock}
          tone="danger"
        />
      </div>

      <Toolbar
        actions={
          <button
            className="button button-secondary"
            type="button"
            onClick={result.retry}
            disabled={result.status === 'loading'}
          >
            <RefreshCw size={16} /> {t('Actualiser')}
          </button>
        }
      >
        <Field label={t('Recherche')}>
          <input
            value={draft.q}
            maxLength={100}
            placeholder={t('Référence ou nom')}
            onChange={(event) => setDraft({ ...draft, q: event.target.value })}
          />
        </Field>
        <Field label={t('Type')}>
          <select
            value={draft.type}
            onChange={(event) =>
              setDraft({
                ...draft,
                type: event.target.value as ProductType | '',
              })
            }
          >
            <option value="">{t('Tous les types')}</option>
            {Object.entries(typeLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <label className="check-field">
          <input
            type="checkbox"
            checked={draft.belowMinimum}
            onChange={(event) =>
              setDraft({ ...draft, belowMinimum: event.target.checked })
            }
          />
          {t('Sous le minimum uniquement')}
        </label>
        <Field label={t('Par page')}>
          <select
            value={draft.size}
            onChange={(event) =>
              setDraft({ ...draft, size: Number(event.target.value) })
            }
          >
            {[10, 20, 50].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </Field>
        <button
          className="button button-primary"
          type="button"
          onClick={() => setFilters({ ...draft, page: 1 })}
        >
          {t('Filtrer')}
        </button>
      </Toolbar>

      {result.status === 'loading' && (
        <SkeletonTable columns={6} label={t('Chargement des produits…')} />
      )}
      {result.status === 'error' && (
        <ProblemPanel error={result.error} onRetry={result.retry} />
      )}
      {result.status === 'ready' && result.data.total === 0 && (
        <EmptyState
          icon={Boxes}
          title={t('Aucun produit pour ces filtres')}
          description={t(
            'Élargissez la recherche ou désactivez le filtre « sous le minimum ».',
          )}
          action={
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setDraft(initialFilters);
                setFilters(initialFilters);
              }}
            >
              {t('Réinitialiser les filtres')}
            </button>
          }
        />
      )}
      {result.status === 'ready' && result.data.total > 0 && (
        <>
          <DataTable
            caption={t('Produits actifs du catalogue')}
            head={
              <tr>
                <th scope="col">{t('Référence')}</th>
                <th scope="col">{t('Produit')}</th>
                <th scope="col">{t('Type')}</th>
                <th scope="col">{t('Stock')}</th>
                <th scope="col">{t('Minimum')}</th>
                <th scope="col">{t('Niveau')}</th>
                <th scope="col">{t('Emplacement')}</th>
                <th scope="col">{t('Action')}</th>
              </tr>
            }
          >
            {result.data.items.map((product) => (
              <tr key={product.id}>
                <td>
                  <code className="code">{product.reference}</code>
                </td>
                <td>
                  <strong>{product.name}</strong>
                  {product.chemical?.casNumber && (
                    <small className="cell-detail">
                      {t('CAS')} {product.chemical.casNumber}
                    </small>
                  )}
                </td>
                <td>{typeLabels[product.type]}</td>
                <td>
                  <strong>{formatNumber(product.currentStock, 3)}</strong>{' '}
                  <small>{product.unit}</small>
                  <ProgressBar
                    value={product.currentStock}
                    max={Math.max(
                      product.minimumStock * 2,
                      product.currentStock,
                      1,
                    )}
                    tone={toneForLevel[product.level] ?? 'success'}
                    label={t('Stock de {name}', { name: product.name })}
                  />
                </td>
                <td>
                  {formatNumber(product.minimumStock, 3)} {product.unit}
                </td>
                <td>
                  <StatusBadge tone={toneForLevel[product.level] ?? 'success'}>
                    {levelLabels[product.level]}
                  </StatusBadge>
                </td>
                <td>{product.location ?? '—'}</td>
                <td>
                  <button
                    className="button button-small button-secondary"
                    type="button"
                    onClick={() => setSelected(product.id)}
                  >
                    {t('Ouvrir')} {product.reference}
                  </button>
                </td>
              </tr>
            ))}
          </DataTable>
          <Pagination
            page={result.data.page}
            size={result.data.size}
            total={result.data.total}
            onPage={(page) => setFilters({ ...filters, page })}
          />
        </>
      )}

      {selected !== null && (
        <ProductDetail
          id={selected}
          roles={roles}
          onClose={() => setSelected(null)}
          onChanged={() => {
            result.retry();
            expiring.retry();
          }}
        />
      )}
    </>
  );
}

function ProductDetail({
  id,
  roles,
  onClose,
  onChanged,
}: {
  id: number;
  roles: string[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const detail = useApiQuery(`product:${id}`, async (signal) => {
    const [product, lots, movements] = await Promise.all([
      getProduct(id, signal),
      productLots(id, signal),
      productMovements(id, signal),
    ]);
    return { product, lots, movements };
  });
  const [tab, setTab] = useState('lots');
  const [mode, setMode] = useState<
    'receipt' | 'consumption' | 'adjustment' | null
  >(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [lotNumber, setLotNumber] = useState('');
  const [quantity, setQuantity] = useState('');
  const [receivedOn, setReceivedOn] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [expiresOn, setExpiresOn] = useState('');
  const [lotLocation, setLotLocation] = useState('');
  const [reason, setReason] = useState('');
  const [interventionId, setInterventionId] = useState('');
  const [lotId, setLotId] = useState('');
  const [delta, setDelta] = useState('');

  const product = detail.status === 'ready' ? detail.data.product : undefined;
  const lots = detail.status === 'ready' ? detail.data.lots : [];
  const canReceive =
    roles.includes('TECHNICIEN') ||
    roles.includes('RESPONSABLE_POLE') ||
    roles.includes('DIRECTEUR');
  const canAdjust =
    roles.includes('RESPONSABLE_POLE') || roles.includes('DIRECTEUR');

  function run(task: () => Promise<{ applied: boolean }>, message: string) {
    setBusy(true);
    setError('');
    setNotice('');
    void task()
      .then((response) => {
        setNotice(
          response.applied
            ? message
            : t('{message} Rejeu idempotent : le mouvement existait déjà.', {
                message: message,
              }),
        );
        setMode(null);
        detail.retry();
        onChanged();
      })
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setBusy(false));
  }

  return (
    <Drawer
      title={product ? product.name : t('Produit')}
      subtitle={
        product ? `${product.reference} · ${product.unit}` : t('Chargement…')
      }
      onClose={onClose}
      wide
    >
      {detail.status === 'loading' && (
        <SkeletonTable
          columns={3}
          rows={4}
          label={t('Chargement de la fiche…')}
        />
      )}
      {detail.status === 'error' && (
        <ProblemPanel error={detail.error} onRetry={detail.retry} />
      )}
      {detail.status === 'ready' && product && (
        <>
          <div className="detail-topline">
            <StatusBadge tone={toneForLevel[product.level] ?? 'success'}>
              {levelLabels[product.level]}
            </StatusBadge>
            <StatusBadge tone={product.active ? 'success' : 'neutral'}>
              {product.active ? t('Actif') : t('Inactif')}
            </StatusBadge>
            <span className="detail-version">
              {t('Version')} {product.version}
            </span>
          </div>

          <div className="stock-summary">
            <div>
              <small>{t('Stock actuel')}</small>
              <strong>{formatNumber(product.currentStock, 3)}</strong>
              <span>{product.unit}</span>
            </div>
            <div>
              <small>{t('Minimum')}</small>
              <strong>{formatNumber(product.minimumStock, 3)}</strong>
              <span>{product.unit}</span>
            </div>
            <div>
              <small>{t('Emplacement')}</small>
              <strong className="stock-location">
                {product.location ?? t('Non renseigné')}
              </strong>
            </div>
          </div>

          <dl className="detail-grid">
            <div>
              <dt>{t('Type')}</dt>
              <dd>{typeLabels[product.type]}</dd>
            </div>
            <div>
              <dt>{t('Référence fabricant')}</dt>
              <dd>{product.manufacturerReference ?? '—'}</dd>
            </div>
            <div>
              <dt>{t('Créé le')}</dt>
              <dd>{formatDateTime(product.createdAt)}</dd>
            </div>
            <div>
              <dt>{t('Modifié le')}</dt>
              <dd>{formatDateTime(product.updatedAt)}</dd>
            </div>
            {product.chemical && (
              <>
                <div>
                  <dt>{t('Formule')}</dt>
                  <dd>{product.chemical.formula ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('CAS')}</dt>
                  <dd>{product.chemical.casNumber ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('Classe de stockage')}</dt>
                  <dd>{product.chemical.storageClass ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('Pictogrammes')}</dt>
                  <dd>{product.chemical.hazardPictograms ?? '—'}</dd>
                </div>
              </>
            )}
          </dl>

          {product.chemical?.incompatibilities && (
            <section className="detail-section">
              <h3>{t('Incompatibilités')}</h3>
              <p>{product.chemical.incompatibilities}</p>
            </section>
          )}

          {notice && <InlineNotice tone="success">{notice}</InlineNotice>}
          {error && <InlineNotice tone="danger">{error}</InlineNotice>}

          <Tabs
            label={t('Détails du produit')}
            active={tab}
            onChange={setTab}
            tabs={[
              { id: 'lots', label: t('Lots'), count: lots.length },
              {
                id: 'movements',
                label: t('Mouvements'),
                count: detail.data.movements.total,
              },
            ]}
          />

          {tab === 'lots' && (
            <>
              {lots.length === 0 ? (
                <EmptyState
                  icon={PackagePlus}
                  title={t('Aucun lot en stock')}
                  description={t(
                    'Réceptionnez un premier lot pour alimenter le ledger.',
                  )}
                />
              ) : (
                <DataTable
                  caption={t('Lots du produit en ordre FEFO')}
                  head={
                    <tr>
                      <th scope="col">{t('Lot')}</th>
                      <th scope="col">{t('Reçu le')}</th>
                      <th scope="col">{t('Péremption')}</th>
                      <th scope="col">{t('Disponible')}</th>
                      <th scope="col">{t('Emplacement')}</th>
                    </tr>
                  }
                >
                  {lots.map((lot: Lot) => {
                    const expired =
                      lot.expiresOn !== null &&
                      lot.expiresOn < new Date().toISOString().slice(0, 10);
                    return (
                      <tr key={lot.id}>
                        <td>
                          <code className="code">{lot.lotNumber}</code>
                        </td>
                        <td>{formatDate(lot.receivedOn)}</td>
                        <td>
                          {formatDate(lot.expiresOn)}
                          {expired && (
                            <StatusBadge tone="danger">
                              {t('Périmé')}
                            </StatusBadge>
                          )}
                        </td>
                        <td>
                          {formatNumber(lot.available, 3)} {product.unit}
                        </td>
                        <td>{lot.location ?? '—'}</td>
                      </tr>
                    );
                  })}
                </DataTable>
              )}
            </>
          )}

          {tab === 'movements' && (
            <DataTable
              caption={t('Ledger des mouvements du produit')}
              head={
                <tr>
                  <th scope="col">{t('Date')}</th>
                  <th scope="col">{t('Type')}</th>
                  <th scope="col">{t('Quantité')}</th>
                  <th scope="col">{t('Solde')}</th>
                  <th scope="col">{t('Motif')}</th>
                  <th scope="col">{t('Intervention')}</th>
                  <th scope="col">{t('Acteur')}</th>
                </tr>
              }
            >
              {detail.data.movements.items.map((movement: Movement) => (
                <tr key={movement.id}>
                  <td>{formatDateTime(movement.at)}</td>
                  <td>
                    <StatusBadge
                      tone={
                        movement.type === 'ENTREE'
                          ? 'success'
                          : movement.type === 'SORTIE'
                            ? 'warning'
                            : 'info'
                      }
                    >
                      {movement.type === 'ENTREE'
                        ? t('Entrée')
                        : movement.type === 'SORTIE'
                          ? t('Sortie')
                          : t('Ajustement')}
                    </StatusBadge>
                  </td>
                  <td>
                    {movement.quantity > 0 ? '+' : ''}
                    {formatNumber(movement.quantity, 3)}
                  </td>
                  <td>{formatNumber(movement.balanceAfter, 3)}</td>
                  <td>{movement.reason ?? '—'}</td>
                  <td>
                    {movement.interventionId
                      ? `n° ${movement.interventionId}`
                      : '—'}
                  </td>
                  <td>{formatPerson(movement.actor)}</td>
                </tr>
              ))}
            </DataTable>
          )}

          <section className="detail-section action-zone">
            <h3>{t('Actions autorisées')}</h3>
            <div className="button-row">
              {canReceive && (
                <>
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={() => setMode('receipt')}
                  >
                    <PackagePlus size={16} /> {t('Réceptionner un lot')}
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setMode('consumption')}
                  >
                    <PackageMinus size={16} /> {t('Consommer')}
                  </button>
                </>
              )}
              {canAdjust && (
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => setMode('adjustment')}
                >
                  <SlidersHorizontal size={16} /> {t('Ajuster un lot')}
                </button>
              )}
              {!canReceive && !canAdjust && (
                <p className="muted">
                  {t('Votre rôle donne un accès en lecture au stock.')}
                </p>
              )}
            </div>

            {mode === 'receipt' && (
              <form
                className="inline-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(
                    () =>
                      receiveStock(product.id, {
                        lotNumber,
                        quantity: Number(quantity),
                        receivedOn,
                        expiresOn: expiresOn || null,
                        location: lotLocation || null,
                      }),
                    t('Lot réceptionné.'),
                  );
                }}
              >
                <div className="field-row">
                  <Field label={t('Numéro de lot')}>
                    <input
                      required
                      maxLength={60}
                      value={lotNumber}
                      onChange={(event) => setLotNumber(event.target.value)}
                    />
                  </Field>
                  <Field label={t('Quantité ({unit})', { unit: product.unit })}>
                    <input
                      required
                      type="number"
                      min="0.001"
                      step="0.001"
                      value={quantity}
                      onChange={(event) => setQuantity(event.target.value)}
                    />
                  </Field>
                </div>
                <div className="field-row">
                  <Field label={t('Date de réception')}>
                    <input
                      required
                      type="date"
                      value={receivedOn}
                      onChange={(event) => setReceivedOn(event.target.value)}
                    />
                  </Field>
                  <Field label={t('Péremption (optionnel)')}>
                    <input
                      type="date"
                      min={receivedOn}
                      value={expiresOn}
                      onChange={(event) => setExpiresOn(event.target.value)}
                    />
                  </Field>
                  <Field label={t('Emplacement (optionnel)')}>
                    <input
                      maxLength={120}
                      value={lotLocation}
                      onChange={(event) => setLotLocation(event.target.value)}
                    />
                  </Field>
                </div>
                <div className="button-row">
                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={busy}
                  >
                    {t('Réceptionner')}
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setMode(null)}
                  >
                    {t('Annuler')}
                  </button>
                </div>
              </form>
            )}

            {mode === 'consumption' && (
              <form
                className="inline-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(
                    () =>
                      consumeStock(product.id, {
                        quantity: Number(quantity),
                        reason,
                        interventionId: interventionId
                          ? Number(interventionId)
                          : null,
                      }),
                    t('Consommation enregistrée.'),
                  );
                }}
              >
                <div className="field-row">
                  <Field label={t('Quantité ({unit})', { unit: product.unit })}>
                    <input
                      required
                      type="number"
                      min="0.001"
                      step="0.001"
                      value={quantity}
                      onChange={(event) => setQuantity(event.target.value)}
                    />
                  </Field>
                  <Field label={t('Intervention liée (optionnel)')}>
                    <input
                      type="number"
                      min="1"
                      value={interventionId}
                      onChange={(event) =>
                        setInterventionId(event.target.value)
                      }
                    />
                  </Field>
                </div>
                <Field label={t('Motif')}>
                  <input
                    required
                    maxLength={255}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </Field>
                <div className="button-row">
                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={busy}
                  >
                    {t('Consommer')}
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setMode(null)}
                  >
                    {t('Annuler')}
                  </button>
                </div>
              </form>
            )}

            {mode === 'adjustment' && (
              <form
                className="inline-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(
                    () =>
                      adjustStock(product.id, {
                        lotId: Number(lotId),
                        delta: Number(delta),
                        reason,
                      }),
                    t('Ajustement enregistré.'),
                  );
                }}
              >
                <div className="field-row">
                  <Field label={t('Lot')}>
                    <select
                      required
                      value={lotId}
                      onChange={(event) => setLotId(event.target.value)}
                    >
                      <option value="">{t('Choisir un lot')}</option>
                      {lots.map((lot) => (
                        <option key={lot.id} value={lot.id}>
                          {lot.lotNumber} — {formatNumber(lot.available, 3)}{' '}
                          {product.unit}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label={t('Delta signé')}>
                    <input
                      required
                      type="number"
                      step="0.001"
                      value={delta}
                      onChange={(event) => setDelta(event.target.value)}
                    />
                  </Field>
                </div>
                <Field label={t('Motif')}>
                  <input
                    required
                    maxLength={255}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </Field>
                <div className="button-row">
                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={busy}
                  >
                    {t('Ajuster')}
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setMode(null)}
                  >
                    {t('Annuler')}
                  </button>
                </div>
              </form>
            )}
          </section>
        </>
      )}
    </Drawer>
  );
}

function ExpiringPanel() {
  const result = useApiQuery('expiring:30', (signal) =>
    expiringLots(30, signal),
  );
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <div className="section-heading">
        <div>
          <h2>{t('Lots à échéance sous 30 jours')}</h2>
          <p>
            {t(
              'Les lots périmés ne sont jamais consommés par l’allocation FEFO.',
            )}
          </p>
        </div>
        <button
          className="button button-secondary"
          type="button"
          onClick={result.retry}
          disabled={result.status === 'loading'}
        >
          <RefreshCw size={16} /> {t('Actualiser')}
        </button>
      </div>
      {result.status === 'loading' && (
        <SkeletonTable
          columns={5}
          label={t('Chargement des lots à échéance…')}
        />
      )}
      {result.status === 'error' && (
        <ProblemPanel error={result.error} onRetry={result.retry} />
      )}
      {result.status === 'ready' && result.data.length === 0 && (
        <EmptyState
          icon={PackageCheck}
          title={t('Aucun lot à échéance')}
          description={t(
            'Les lots sans date de péremption ou expirant après 30 jours ne sont pas listés ici.',
          )}
        />
      )}
      {result.status === 'ready' && result.data.length > 0 && (
        <DataTable
          caption={t('Lots expirant ou périmés')}
          head={
            <tr>
              <th scope="col">{t('Produit')}</th>
              <th scope="col">{t('Lot')}</th>
              <th scope="col">{t('Péremption')}</th>
              <th scope="col">{t('Disponible')}</th>
              <th scope="col">{t('Emplacement')}</th>
              <th scope="col">{t('État')}</th>
            </tr>
          }
        >
          {result.data.map((lot) => (
            <tr key={lot.id}>
              <td>
                <strong>
                  {t('Produit #')}
                  {lot.productId}
                </strong>
              </td>
              <td>
                <code className="code">{lot.lotNumber}</code>
              </td>
              <td>{formatDate(lot.expiresOn)}</td>
              <td>{formatNumber(lot.available, 3)}</td>
              <td>{lot.location ?? '—'}</td>
              <td>
                <StatusBadge
                  tone={
                    lot.expiresOn && lot.expiresOn < today
                      ? 'danger'
                      : 'warning'
                  }
                >
                  {lot.expiresOn && lot.expiresOn < today
                    ? t('Périmé')
                    : t('Bientôt')}
                </StatusBadge>
              </td>
            </tr>
          ))}
        </DataTable>
      )}
    </>
  );
}
