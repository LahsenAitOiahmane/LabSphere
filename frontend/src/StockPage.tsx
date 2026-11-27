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

const typeLabels: Record<ProductType, string> = {
  CHIMIQUE: 'Chimique',
  CONSOMMABLE: 'Consommable',
  PIECE_DETACHEE: 'Pièce détachée',
};

const levelLabels = {
  NORMAL: 'Normal',
  FAIBLE: 'Faible',
  CRITIQUE: 'Critique',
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
        eyebrow="MODULE · STOCKS"
        title="Stocks"
        description="Suivre les produits, les lots et le ledger immuable des entrées, sorties et ajustements."
        icon={Boxes}
        meta={
          <>
            <StatusBadge tone="success">Allocation FEFO</StatusBadge>
            <span className="page-meta-item">
              <CalendarClock size={14} /> Péremptions surveillées
            </span>
          </>
        }
      />
      <AuthGate moduleName="Stocks">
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
        label="Vues du module stocks"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'catalogue', label: 'Catalogue' },
          { id: 'expiring', label: 'Lots à échéance' },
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
          label="Produits actifs"
          value={
            result.status === 'ready' ? formatNumber(result.data.total) : '—'
          }
          detail="Catalogue du laboratoire"
          icon={Boxes}
          tone="info"
        />
        <MetricCard
          label="Sous le minimum"
          value={result.status === 'ready' ? low : '—'}
          detail="Sur cette page"
          icon={SlidersHorizontal}
          tone="warning"
        />
        <MetricCard
          label="Lots à échéance"
          value={
            expiring.status === 'ready'
              ? formatNumber(expiring.data.length)
              : '—'
          }
          detail="Sous 30 jours ou périmés"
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
            <RefreshCw size={16} /> Actualiser
          </button>
        }
      >
        <Field label="Recherche">
          <input
            value={draft.q}
            maxLength={100}
            placeholder="Référence ou nom"
            onChange={(event) => setDraft({ ...draft, q: event.target.value })}
          />
        </Field>
        <Field label="Type">
          <select
            value={draft.type}
            onChange={(event) =>
              setDraft({
                ...draft,
                type: event.target.value as ProductType | '',
              })
            }
          >
            <option value="">Tous les types</option>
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
          Sous le minimum uniquement
        </label>
        <Field label="Par page">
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
          Filtrer
        </button>
      </Toolbar>

      {result.status === 'loading' && (
        <SkeletonTable columns={6} label="Chargement des produits…" />
      )}
      {result.status === 'error' && (
        <ProblemPanel error={result.error} onRetry={result.retry} />
      )}
      {result.status === 'ready' && result.data.total === 0 && (
        <EmptyState
          icon={Boxes}
          title="Aucun produit pour ces filtres"
          description="Élargissez la recherche ou désactivez le filtre « sous le minimum »."
          action={
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setDraft(initialFilters);
                setFilters(initialFilters);
              }}
            >
              Réinitialiser les filtres
            </button>
          }
        />
      )}
      {result.status === 'ready' && result.data.total > 0 && (
        <>
          <DataTable
            caption="Produits actifs du catalogue"
            head={
              <tr>
                <th scope="col">Référence</th>
                <th scope="col">Produit</th>
                <th scope="col">Type</th>
                <th scope="col">Stock</th>
                <th scope="col">Minimum</th>
                <th scope="col">Niveau</th>
                <th scope="col">Emplacement</th>
                <th scope="col">Action</th>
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
                      CAS {product.chemical.casNumber}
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
                    label={`Stock de ${product.name}`}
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
                    Ouvrir {product.reference}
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
            : `${message} Rejeu idempotent : le mouvement existait déjà.`,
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
      title={product ? product.name : 'Produit'}
      subtitle={
        product ? `${product.reference} · ${product.unit}` : 'Chargement…'
      }
      onClose={onClose}
      wide
    >
      {detail.status === 'loading' && (
        <SkeletonTable columns={3} rows={4} label="Chargement de la fiche…" />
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
              {product.active ? 'Actif' : 'Inactif'}
            </StatusBadge>
            <span className="detail-version">Version {product.version}</span>
          </div>

          <div className="stock-summary">
            <div>
              <small>Stock actuel</small>
              <strong>{formatNumber(product.currentStock, 3)}</strong>
              <span>{product.unit}</span>
            </div>
            <div>
              <small>Minimum</small>
              <strong>{formatNumber(product.minimumStock, 3)}</strong>
              <span>{product.unit}</span>
            </div>
            <div>
              <small>Emplacement</small>
              <strong className="stock-location">
                {product.location ?? 'Non renseigné'}
              </strong>
            </div>
          </div>

          <dl className="detail-grid">
            <div>
              <dt>Type</dt>
              <dd>{typeLabels[product.type]}</dd>
            </div>
            <div>
              <dt>Référence fabricant</dt>
              <dd>{product.manufacturerReference ?? '—'}</dd>
            </div>
            <div>
              <dt>Créé le</dt>
              <dd>{formatDateTime(product.createdAt)}</dd>
            </div>
            <div>
              <dt>Modifié le</dt>
              <dd>{formatDateTime(product.updatedAt)}</dd>
            </div>
            {product.chemical && (
              <>
                <div>
                  <dt>Formule</dt>
                  <dd>{product.chemical.formula ?? '—'}</dd>
                </div>
                <div>
                  <dt>CAS</dt>
                  <dd>{product.chemical.casNumber ?? '—'}</dd>
                </div>
                <div>
                  <dt>Classe de stockage</dt>
                  <dd>{product.chemical.storageClass ?? '—'}</dd>
                </div>
                <div>
                  <dt>Pictogrammes</dt>
                  <dd>{product.chemical.hazardPictograms ?? '—'}</dd>
                </div>
              </>
            )}
          </dl>

          {product.chemical?.incompatibilities && (
            <section className="detail-section">
              <h3>Incompatibilités</h3>
              <p>{product.chemical.incompatibilities}</p>
            </section>
          )}

          {notice && <InlineNotice tone="success">{notice}</InlineNotice>}
          {error && <InlineNotice tone="danger">{error}</InlineNotice>}

          <Tabs
            label="Détails du produit"
            active={tab}
            onChange={setTab}
            tabs={[
              { id: 'lots', label: 'Lots', count: lots.length },
              {
                id: 'movements',
                label: 'Mouvements',
                count: detail.data.movements.total,
              },
            ]}
          />

          {tab === 'lots' && (
            <>
              {lots.length === 0 ? (
                <EmptyState
                  icon={PackagePlus}
                  title="Aucun lot en stock"
                  description="Réceptionnez un premier lot pour alimenter le ledger."
                />
              ) : (
                <DataTable
                  caption="Lots du produit en ordre FEFO"
                  head={
                    <tr>
                      <th scope="col">Lot</th>
                      <th scope="col">Reçu le</th>
                      <th scope="col">Péremption</th>
                      <th scope="col">Disponible</th>
                      <th scope="col">Emplacement</th>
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
                            <StatusBadge tone="danger">Périmé</StatusBadge>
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
              caption="Ledger des mouvements du produit"
              head={
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Type</th>
                  <th scope="col">Quantité</th>
                  <th scope="col">Solde</th>
                  <th scope="col">Motif</th>
                  <th scope="col">Intervention</th>
                  <th scope="col">Acteur</th>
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
                        ? 'Entrée'
                        : movement.type === 'SORTIE'
                          ? 'Sortie'
                          : 'Ajustement'}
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
            <h3>Actions autorisées</h3>
            <div className="button-row">
              {canReceive && (
                <>
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={() => setMode('receipt')}
                  >
                    <PackagePlus size={16} /> Réceptionner un lot
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setMode('consumption')}
                  >
                    <PackageMinus size={16} /> Consommer
                  </button>
                </>
              )}
              {canAdjust && (
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => setMode('adjustment')}
                >
                  <SlidersHorizontal size={16} /> Ajuster un lot
                </button>
              )}
              {!canReceive && !canAdjust && (
                <p className="muted">
                  Votre rôle donne un accès en lecture au stock.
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
                    'Lot réceptionné.',
                  );
                }}
              >
                <div className="field-row">
                  <Field label="Numéro de lot">
                    <input
                      required
                      maxLength={60}
                      value={lotNumber}
                      onChange={(event) => setLotNumber(event.target.value)}
                    />
                  </Field>
                  <Field label={`Quantité (${product.unit})`}>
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
                  <Field label="Date de réception">
                    <input
                      required
                      type="date"
                      value={receivedOn}
                      onChange={(event) => setReceivedOn(event.target.value)}
                    />
                  </Field>
                  <Field label="Péremption (optionnel)">
                    <input
                      type="date"
                      min={receivedOn}
                      value={expiresOn}
                      onChange={(event) => setExpiresOn(event.target.value)}
                    />
                  </Field>
                  <Field label="Emplacement (optionnel)">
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
                    Réceptionner
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setMode(null)}
                  >
                    Annuler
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
                    'Consommation enregistrée.',
                  );
                }}
              >
                <div className="field-row">
                  <Field label={`Quantité (${product.unit})`}>
                    <input
                      required
                      type="number"
                      min="0.001"
                      step="0.001"
                      value={quantity}
                      onChange={(event) => setQuantity(event.target.value)}
                    />
                  </Field>
                  <Field label="Intervention liée (optionnel)">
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
                <Field label="Motif">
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
                    Consommer
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setMode(null)}
                  >
                    Annuler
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
                    'Ajustement enregistré.',
                  );
                }}
              >
                <div className="field-row">
                  <Field label="Lot">
                    <select
                      required
                      value={lotId}
                      onChange={(event) => setLotId(event.target.value)}
                    >
                      <option value="">Choisir un lot</option>
                      {lots.map((lot) => (
                        <option key={lot.id} value={lot.id}>
                          {lot.lotNumber} — {formatNumber(lot.available, 3)}{' '}
                          {product.unit}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Delta signé">
                    <input
                      required
                      type="number"
                      step="0.001"
                      value={delta}
                      onChange={(event) => setDelta(event.target.value)}
                    />
                  </Field>
                </div>
                <Field label="Motif">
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
                    Ajuster
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setMode(null)}
                  >
                    Annuler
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
          <h2>Lots à échéance sous 30 jours</h2>
          <p>
            Les lots périmés ne sont jamais consommés par l’allocation FEFO.
          </p>
        </div>
        <button
          className="button button-secondary"
          type="button"
          onClick={result.retry}
          disabled={result.status === 'loading'}
        >
          <RefreshCw size={16} /> Actualiser
        </button>
      </div>
      {result.status === 'loading' && (
        <SkeletonTable columns={5} label="Chargement des lots à échéance…" />
      )}
      {result.status === 'error' && (
        <ProblemPanel error={result.error} onRetry={result.retry} />
      )}
      {result.status === 'ready' && result.data.length === 0 && (
        <EmptyState
          icon={PackageCheck}
          title="Aucun lot à échéance"
          description="Les lots sans date de péremption ou expirant après 30 jours ne sont pas listés ici."
        />
      )}
      {result.status === 'ready' && result.data.length > 0 && (
        <DataTable
          caption="Lots expirant ou périmés"
          head={
            <tr>
              <th scope="col">Produit</th>
              <th scope="col">Lot</th>
              <th scope="col">Péremption</th>
              <th scope="col">Disponible</th>
              <th scope="col">Emplacement</th>
              <th scope="col">État</th>
            </tr>
          }
        >
          {result.data.map((lot) => (
            <tr key={lot.id}>
              <td>
                <strong>Produit #{lot.productId}</strong>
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
                    ? 'Périmé'
                    : 'Bientôt'}
                </StatusBadge>
              </td>
            </tr>
          ))}
        </DataTable>
      )}
    </>
  );
}
