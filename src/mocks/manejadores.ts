import { http, HttpResponse, delay } from 'msw';
import type { ApiAdminUserUpdate, ApiCurrencyType, ApiValueChain, ApiCompany, ApiCompanyCustomer, ApiUserBase, ApiProcessingAction, ApiFacility, ApiCompanyActionRequest, ApiCompanyGet, ApiCompanyUpdate, ApiCompanyUser, ApiFinalProduct, ApiKnowledgeBlog, ApiProduct, ApiProductLabel, ApiProductLabelBatch, ApiProductLabelCompanyDocument, ApiProductLabelContent, ApiProductLabelFeedback, ApiUserGet } from '@/api/gen/types.gen';
import { ETIQUETA_DEMO, QR_DEMO, etiqueta, qr } from './datos/vitrina';
import type { ApiUserCustomer } from '@/api/gen/types.gen';
import { accionesProcesamiento, clientes, instalacionVecina, pagosIniciales, procesosIniciales, productoFinalQr, acopiadores, agrupar, entregasIniciales, historiaDe, instalaciones, loteProcesado, recalcular, semiproductos, tiposEvidencia, usuariosEmpresa } from './datos/stock';
import type { ApiBulkPayment, ApiPayment, ApiProcessingOrder, ApiPurchaseOrder, ApiStockOrder } from '@/api/gen/types.gen';
import { EMPRESA_DEMO, capasMapa, paises, parcelasDe, parcelasGis, productoresIniciales, productoresInstitucion, tiposCertificacion, tiposProducto } from './datos/productores';
import { cadenasActivas, cuentasInstancia, fichaEmpresaDemo, instalacionesEmpresa, monedas, tiposInstalacion } from './datos/empresa';
import { conocimientoIniciales, contenidoDe, empresasInstancia, estadisticasDemo, etiquetasIniciales, finalesIniciales, lotesIniciales, mediosEmpresa, opinionesIniciales, productosIniciales, unidadesMedida, type EtiquetaSimulada } from './datos/productos';

/**
 * Respuestas simuladas con la misma forma que el backend ({ status, data }).
 * Ingreso de prueba: demo@inatrace.local / demo1234.
 */
const ok = <T,>(data?: T) => HttpResponse.json({ status: 'OK', data });
const error = (http: number, status: string, errorMessage: string) => HttpResponse.json({ status, errorMessage }, { status: http });

const CLAVE_SESION = 'simulado.sesion';
const conSesion = () => sessionStorage.getItem(CLAVE_SESION) === '1';

let usuario: ApiUserGet = { id: 7, email: 'demo@inatrace.local', name: 'Ana', surname: 'Demo', status: 'ACTIVE', role: 'USER', language: 'ES', companyIds: [1], companyIdsAdmin: [1] };

// Productores: se guardan en sessionStorage para que sobrevivan a una recarga (como un backend).
const CLAVE_PRODUCTORES = 'simulado.productores';
// Productores y recolectores (acopiadores) en la misma lista, como en el backend; se separan por tipo.
const nombresDocumento = new Map<number, string>();
/** Dos filas de la planilla que coinciden con productores ya cargados: una trae parcelas y otra no. */
function duplicadosDeImportacion(): ApiUserCustomer[] {
  const conParcelas = leerProductores().find((x) => x.name === 'Rosa');
  const sinParcelas = leerProductores().find((x) => x.name === 'Pedro');
  const poligono = [{ latitude: 15.06, longitude: -91.5 }, { latitude: 15.061, longitude: -91.5 }, { latitude: 15.061, longitude: -91.499 }];
  return [
    { ...conParcelas, id: undefined, location: { ...conParcelas?.location, address: { ...conParcelas?.location?.address, city: 'Quetzaltenango' } }, plots: [{ plotName: 'La Ladera', coordinates: poligono }] },
    { ...sinParcelas, id: undefined, plots: [] },
  ] as ApiUserCustomer[];
}
const leerProductores = (): ApiUserCustomer[] => JSON.parse(sessionStorage.getItem(CLAVE_PRODUCTORES) ?? 'null') ?? [...productoresIniciales, ...acopiadores];
const deTipo = (p: ApiUserCustomer, tipo: string) => (p.type ?? 'FARMER') === tipo;
const guardarProductores = (l: ApiUserCustomer[]) => sessionStorage.setItem(CLAVE_PRODUCTORES, JSON.stringify(l));
let siguienteId = 500;
// Entregas: igual que los productores, en sessionStorage.
const CLAVE_ENTREGAS = 'simulado.entregas';
const leerEntregas = (): ApiStockOrder[] => JSON.parse(sessionStorage.getItem(CLAVE_ENTREGAS) ?? 'null') ?? entregasIniciales;
const guardarEntregas = (l: ApiStockOrder[]) => sessionStorage.setItem(CLAVE_ENTREGAS, JSON.stringify(l));
// Pagos: en sessionStorage; al pagar o borrar se recalcula el saldo de la entrega, como el backend.
const CLAVE_PAGOS = 'simulado.pagos';
const CLAVE_MASIVOS = 'simulado.masivos';
const leerPagos = (): ApiPayment[] => JSON.parse(sessionStorage.getItem(CLAVE_PAGOS) ?? 'null') ?? pagosIniciales;
const guardarPagos = (l: ApiPayment[]) => sessionStorage.setItem(CLAVE_PAGOS, JSON.stringify(l));
const leerMasivos = (): ApiBulkPayment[] => JSON.parse(sessionStorage.getItem(CLAVE_MASIVOS) ?? '[]');
const guardarMasivos = (l: ApiBulkPayment[]) => sessionStorage.setItem(CLAVE_MASIVOS, JSON.stringify(l));

/** Lo pagado de una entrega = suma de sus pagos; el saldo = costo − pagado. */
function recalcularSaldo(idEntrega: number) {
  const pagado = leerPagos().filter((p) => p.stockOrder?.id === idEntrega).reduce((s, p) => s + (p.amount ?? 0), 0);
  guardarEntregas(leerEntregas().map((o) => (o.id === idEntrega && typeof o.cost === 'number' ? { ...o, paid: pagado, balance: o.cost - pagado } : o)));
}

function crearPago(p: ApiPayment, enMasivo = false): ApiPayment | string {
  const entrega = leerEntregas().find((o) => o.id === p.stockOrder?.id) ?? pedidos().find((o) => o.id === p.stockOrder?.id);
  if (!entrega) return 'Not a Purchase or Quote order';
  if (p.recipientType === 'COMPANY' && !p.recipientCompany) return 'Recipient company is required when type is COMPANY';
  if (!enMasivo && p.paymentPurposeType === 'FIRST_INSTALLMENT' && !p.receiptDocument) return 'Receipt document has to be provided';
  if ((p.amount ?? 0) < 0) return 'Total amount paid cannot be negative';
  const nuevo: ApiPayment = {
    ...p,
    id: siguienteId++,
    stockOrder: { id: entrega.id, identifier: entrega.identifier, internalLotNumber: entrega.internalLotNumber, orderType: entrega.orderType },
    recipientUserCustomer: entrega.producerUserCustomer,
    recipientCompany: p.recipientType === 'COMPANY' ? entrega.quoteCompany : undefined,
    representativeOfRecipientUserCustomer: entrega.representativeOfProducerUserCustomer,
    preferredWayOfPayment: entrega.preferredWayOfPayment,
    productionDate: entrega.productionDate,
  };
  guardarPagos([...leerPagos(), nuevo]);
  recalcularSaldo(entrega.id!);
  return nuevo;
}

// Procesamientos hechos en el modo simulado: las órdenes y los lotes que producen.
const CLAVE_PRODUCTOS = 'simulado.productos';
const leerProductos = (): ApiProduct[] => JSON.parse(sessionStorage.getItem(CLAVE_PRODUCTOS) ?? 'null') ?? productosIniciales;
const guardarProductos = (l: ApiProduct[]) => sessionStorage.setItem(CLAVE_PRODUCTOS, JSON.stringify(l));
const CLAVE_ROL = 'simulado.rol';
const CLAVE_CLIENTES = 'simulado.clientes';
const leerClientes = (): ApiCompanyCustomer[] => JSON.parse(sessionStorage.getItem(CLAVE_CLIENTES) ?? 'null') ?? clientes;
const guardarClientes = (l: ApiCompanyCustomer[]) => sessionStorage.setItem(CLAVE_CLIENTES, JSON.stringify(l));
const CLAVE_ACCIONES = 'simulado.acciones';
// Con traducciones (la pestaña de acciones edita el nombre por idioma).
const leerAcciones = (): ApiProcessingAction[] =>
  JSON.parse(sessionStorage.getItem(CLAVE_ACCIONES) ?? 'null') ??
  accionesProcesamiento.map((a) => ({ ...a, translations: a.translations ?? (['ES', 'EN', 'DE', 'RW'] as const).map((language) => ({ language, name: a.name, description: '' })) }));
const guardarAcciones = (l: ApiProcessingAction[]) => sessionStorage.setItem(CLAVE_ACCIONES, JSON.stringify(l));
const CLAVE_INSTALACIONES = 'simulado.instalaciones';
const leerInstalaciones = (): ApiFacility[] => JSON.parse(sessionStorage.getItem(CLAVE_INSTALACIONES) ?? 'null') ?? instalacionesEmpresa;
const guardarInstalaciones = (l: ApiFacility[]) => sessionStorage.setItem(CLAVE_INSTALACIONES, JSON.stringify(l));
const activas = () => leerInstalaciones().filter((f) => !f.deactivated);
const CLAVE_EMPRESA = 'simulado.empresa';
const leerEmpresa = (): ApiCompanyGet => JSON.parse(sessionStorage.getItem(CLAVE_EMPRESA) ?? 'null') ?? fichaEmpresaDemo;
const CLAVE_USUARIOS = 'simulado.usuarios-empresa';
const leerUsuarios = (): ApiCompanyUser[] => JSON.parse(sessionStorage.getItem(CLAVE_USUARIOS) ?? 'null') ?? usuariosEmpresa;
const guardarUsuarios = (l: ApiCompanyUser[]) => sessionStorage.setItem(CLAVE_USUARIOS, JSON.stringify(l));
// Empresas de la instancia con su estado (Administración → Empresas).
const CLAVE_EMPRESAS = 'simulado.empresas';
type EmpresaSimulada = { id: number; name: string; status: 'ACTIVE' | 'REGISTERED' | 'DEACTIVATED' };
const ESTADOS_INICIALES: Record<number, EmpresaSimulada['status']> = { 60: 'REGISTERED', 61: 'DEACTIVATED' };
const leerEmpresas = (): EmpresaSimulada[] => JSON.parse(sessionStorage.getItem(CLAVE_EMPRESAS) ?? 'null') ?? empresasInstancia.map((c) => ({ ...c, status: ESTADOS_INICIALES[c.id] ?? 'ACTIVE' }));
const guardarEmpresas = (l: EmpresaSimulada[]) => sessionStorage.setItem(CLAVE_EMPRESAS, JSON.stringify(l));
const nombreEmpresa = (id: number) => leerEmpresas().find((c) => c.id === id) ?? EMPRESA_DEMO;
// Cuentas de la instancia (Administración → Usuarios): las de la empresa demo y algunas más.
const CLAVE_CUENTAS = 'simulado.cuentas';
const leerCuentas = (): ApiUserBase[] =>
  JSON.parse(sessionStorage.getItem(CLAVE_CUENTAS) ?? 'null') ?? [
    ...cuentasInstancia,
    { id: 11, name: 'Marta', surname: 'Solís', email: 'marta@inatrace.local', status: 'CONFIRMED_EMAIL', role: 'USER', language: 'ES' },
    { id: 12, name: 'Jorge', surname: 'Mora', email: 'jorge@inatrace.local', status: 'DEACTIVATED', role: 'USER', language: 'EN' },
    { id: 13, name: 'Elena', surname: 'Ruiz', email: 'elena@inatrace.local', status: 'ACTIVE', role: 'REGIONAL_ADMIN', language: 'ES' },
  ];
const guardarCuentas = (l: ApiUserBase[]) => sessionStorage.setItem(CLAVE_CUENTAS, JSON.stringify(l));
/** Reglas de estado y rol del backend (UserService); a la regional solo se le permite confirmar y activar. */
function accionCuenta(u: ApiUserBase, accion: string, regional: boolean): ApiUserBase | string {
  if (regional && !['CONFIRM_USER_EMAIL', 'ACTIVATE_USER'].includes(accion)) return 'Regional admin not authorized!';
  switch (accion) {
    case 'CONFIRM_USER_EMAIL': return u.status === 'UNCONFIRMED' ? { ...u, status: 'CONFIRMED_EMAIL' } : 'Invalid user status';
    case 'ACTIVATE_USER': return u.status === 'DEACTIVATED' || u.status === 'CONFIRMED_EMAIL' ? { ...u, status: 'ACTIVE' } : 'Invalid user status';
    case 'DEACTIVATE_USER': return u.role === 'SYSTEM_ADMIN' ? 'Cannot change status' : u.status === 'ACTIVE' || u.status === 'CONFIRMED_EMAIL' ? { ...u, status: 'DEACTIVATED' } : 'Invalid user status';
    case 'SET_USER_SYSTEM_ADMIN': return u.status === 'ACTIVE' && u.role !== 'SYSTEM_ADMIN' ? { ...u, role: 'SYSTEM_ADMIN' } : 'Invalid user role';
    case 'SET_USER_REGIONAL_ADMIN': return u.status === 'ACTIVE' && u.role !== 'REGIONAL_ADMIN' ? { ...u, role: 'REGIONAL_ADMIN' } : 'Invalid user role';
    case 'UNSET_USER_SYSTEM_ADMIN': return u.role === 'SYSTEM_ADMIN' ? { ...u, role: 'USER' } : 'Invalid user role';
    case 'UNSET_USER_REGIONAL_ADMIN': return u.role === 'REGIONAL_ADMIN' ? { ...u, role: 'USER' } : 'Invalid user role';
    default: return 'Invalid user status';
  }
}
// Cadenas de valor (Administración → Cadenas de valor). La 1 está en uso: no se puede borrar.
const CLAVE_CADENAS = 'simulado.cadenas';
const camposEvidencia = [
  { id: 31, fieldName: 'humedad', label: 'Humedad (%)', type: 'NUMBER' as const },
  { id: 32, fieldName: 'variedad', label: 'Variedad', type: 'STRING' as const },
];
const leerCadenas = (): ApiValueChain[] =>
  JSON.parse(sessionStorage.getItem(CLAVE_CADENAS) ?? 'null') ?? [
    { ...cadenasActivas[0], description: 'Café de altura de la cooperativa', productType: tiposProducto[0], facilityTypes: tiposInstalacion.slice(0, 2), measureUnitTypes: unidadesMedida.slice(0, 1), processingEvidenceTypes: tiposEvidencia.slice(0, 1), processingEvidenceFields: camposEvidencia.slice(0, 1), semiProducts: semiproductos },
    { ...cadenasActivas[1], description: 'Cacao fino de aroma', productType: tiposProducto[1], facilityTypes: [], measureUnitTypes: [], processingEvidenceTypes: [], processingEvidenceFields: [], semiProducts: [] },
    { id: 3, name: 'Miel', description: 'Piloto suspendido', valueChainStatus: 'DISABLED', productType: tiposProducto[0], facilityTypes: [], measureUnitTypes: [], processingEvidenceTypes: [], processingEvidenceFields: [], semiProducts: [] },
  ];
const guardarCadenas = (l: ApiValueChain[]) => sessionStorage.setItem(CLAVE_CADENAS, JSON.stringify(l));
/** Como el backend: guarda las listas por id contra los catálogos. */
const completarCadena = (c: ApiValueChain): ApiValueChain => {
  const de = <T extends { id?: number }>(cat: T[], l?: { id?: number }[]) => (l ?? []).map((x) => cat.find((y) => y.id === x.id) ?? x) as T[];
  return {
    ...c,
    productType: tiposProducto.find((x) => x.id === c.productType?.id),
    facilityTypes: de(tiposInstalacion, c.facilityTypes),
    measureUnitTypes: de(unidadesMedida, c.measureUnitTypes),
    processingEvidenceTypes: de(tiposEvidencia, c.processingEvidenceTypes),
    processingEvidenceFields: de(camposEvidencia, c.processingEvidenceFields),
    semiProducts: de(semiproductos, c.semiProducts),
  };
};
// Catálogos del sistema (Administración → Catálogos), con estado. Los de ejemplo están en uso: como
// el backend con H31 corregido, borrarlos se rechaza con 400 (antes, 500 genérico).
type ItemSimulado = { id?: number } & Record<string, unknown>;
const CATALOGOS_SIMULADOS: Record<string, { ruta: string; inicial: () => ItemSimulado[]; lista?: string; plano?: boolean; libres?: boolean }> = {
  semiproductos: { ruta: '/api/chain/semi-product', inicial: () => semiproductos },
  'tipos-producto': { ruta: '/api/product-type', inicial: () => tiposProducto },
  'tipos-instalacion': { ruta: '/api/chain/facility-type', inicial: () => tiposInstalacion },
  unidades: { ruta: '/api/chain/measure-unit-type', inicial: () => unidadesMedida },
  'tipos-evidencia': { ruta: '/api/chain/processing-evidence-type', inicial: () => tiposEvidencia },
  'campos-evidencia': { ruta: '/api/chain/processing-evidence-field', inicial: () => camposEvidencia },
  // Propios de esta instalación. Las capas y los factores no tienen quién los use: se borran siempre.
  'capas-mapa': { ruta: '/api/chain/map-layer', inicial: () => capasMapa, libres: true },
  certificaciones: { ruta: '/api/chain/certification-type', inicial: () => tiposCertificacion, plano: true },
  factores: {
    ruta: '/api/chain/conversion/factors', lista: '/api/chain/conversion/factors', plano: true, libres: true,
    inicial: () => [{ id: 71, inputSemiProductId: 3, inputSemiProductName: 'Café cereza', outputSemiProductId: 4, outputSemiProductName: 'Café pergamino', factor: 0.2, enabled: true }],
  },
};
const leerCatalogo = (cat: string): ItemSimulado[] => JSON.parse(sessionStorage.getItem(`simulado.catalogo.${cat}`) ?? 'null') ?? CATALOGOS_SIMULADOS[cat]!.inicial();
const guardarCatalogo = (cat: string, l: ItemSimulado[]) => sessionStorage.setItem(`simulado.catalogo.${cat}`, JSON.stringify(l));
const enUsoInicial = (cat: string, id: number) => !CATALOGOS_SIMULADOS[cat]!.libres && CATALOGOS_SIMULADOS[cat]!.inicial().some((x) => x.id === id);
const CLAVE_MONEDAS = 'simulado.monedas';
const leerMonedas = (): ApiCurrencyType[] =>
  JSON.parse(sessionStorage.getItem(CLAVE_MONEDAS) ?? 'null') ?? [
    ...monedas,
    { id: 4, code: 'CRC', label: 'Costa Rican colón', enabled: false },
    { id: 5, code: 'HNL', label: 'Honduran lempira', enabled: false },
  ];
const CLAVE_AJUSTES = 'simulado.ajustes';
const leerAjustes = (): Record<string, { value?: string; isPublic: boolean }> => JSON.parse(sessionStorage.getItem(CLAVE_AJUSTES) ?? 'null') ?? {};
const administraDemo = (empresa: number) => empresa === EMPRESA_DEMO.id && leerUsuarios().find((u) => u.id === usuario.id)?.companyRole === 'COMPANY_ADMIN';
const esAdministracion = () => ['SYSTEM_ADMIN', 'REGIONAL_ADMIN'].includes(sessionStorage.getItem(CLAVE_ROL) ?? '');
const CLAVE_ETIQUETAS = 'simulado.etiquetas';
const leerEtiquetas = (): EtiquetaSimulada[] => JSON.parse(sessionStorage.getItem(CLAVE_ETIQUETAS) ?? 'null') ?? etiquetasIniciales;
const guardarEtiquetas = (l: EtiquetaSimulada[]) => sessionStorage.setItem(CLAVE_ETIQUETAS, JSON.stringify(l));
const baseEtiqueta = ({ etiqueta: e }: EtiquetaSimulada) => ({ id: e.id, productId: e.productId, uuid: e.uuid, title: e.title, language: e.language, status: e.status });
const etiquetasDe = (producto?: number) => leerEtiquetas().filter((x) => x.etiqueta.productId === producto).map(baseEtiqueta);
const CLAVE_LOTES = 'simulado.lotes';
const leerLotes = (): ApiProductLabelBatch[] => JSON.parse(sessionStorage.getItem(CLAVE_LOTES) ?? 'null') ?? lotesIniciales;
const guardarLotes = (l: ApiProductLabelBatch[]) => sessionStorage.setItem(CLAVE_LOTES, JSON.stringify(l));
const CLAVE_CONOCIMIENTO = 'simulado.conocimiento';
type EntradaSimulada = ApiKnowledgeBlog & { productId: number };
const leerConocimiento = (): EntradaSimulada[] => JSON.parse(sessionStorage.getItem(CLAVE_CONOCIMIENTO) ?? 'null') ?? conocimientoIniciales;
const guardarConocimiento = (l: EntradaSimulada[]) => sessionStorage.setItem(CLAVE_CONOCIMIENTO, JSON.stringify(l));
const CLAVE_OPINIONES = 'simulado.opiniones';
const leerOpiniones = (): ApiProductLabelFeedback[] => JSON.parse(sessionStorage.getItem(CLAVE_OPINIONES) ?? 'null') ?? opinionesIniciales;
/** Página de una lista según limit/offset, como el backend. */
const pagina = <T,>(items: T[], u: URL) => {
  const limit = Number(u.searchParams.get('limit')) || 100, offset = Number(u.searchParams.get('offset')) || 0;
  return ok({ items: items.slice(offset, offset + limit), count: items.length, offset, limit });
};
const CLAVE_FINALES = 'simulado.finales';
const leerFinales = (): ApiFinalProduct[] => JSON.parse(sessionStorage.getItem(CLAVE_FINALES) ?? 'null') ?? finalesIniciales;
const guardarFinales = (l: ApiFinalProduct[]) => sessionStorage.setItem(CLAVE_FINALES, JSON.stringify(l));

const CLAVE_PROCESOS = 'simulado.procesos';
const leerProcesos = (): ApiProcessingOrder[] => JSON.parse(sessionStorage.getItem(CLAVE_PROCESOS) ?? 'null') ?? procesosIniciales;
const guardarProcesos = (l: ApiProcessingOrder[]) => sessionStorage.setItem(CLAVE_PROCESOS, JSON.stringify(l));
const lotesProcesados = () => leerProcesos().flatMap((p) => p.targetStockOrders ?? []).filter((o) => o.orderType !== 'GENERAL_ORDER');
const pedidos = () => leerProcesos().flatMap((p) => p.targetStockOrders ?? []).filter((o) => o.orderType === 'GENERAL_ORDER');
/** Todo el stock: entregas, el lote de ejemplo y lo procesado acá. */
const todoElStock = () => [...leerEntregas(), loteProcesado, ...lotesProcesados()];
const semiDe = (id?: number) => semiproductos.find((x) => x.id === id);

/** Cambia lo disponible de un lote de entrada (entrega guardada o lote procesado). */
function ajustarDisponible(id: number, delta: number) {
  guardarEntregas(leerEntregas().map((o) => (o.id === id ? { ...o, availableQuantity: (o.availableQuantity ?? 0) + delta } : o)));
  guardarProcesos(leerProcesos().map((p) => ({ ...p, targetStockOrders: (p.targetStockOrders ?? []).map((o) => (o.id === id ? { ...o, availableQuantity: (o.availableQuantity ?? 0) + delta } : o)) })));
}

const nombreDe = (o: ApiStockOrder) => `${o.producerUserCustomer?.name ?? ''} ${o.producerUserCustomer?.surname ?? ''}`.toLowerCase();

function listaEntregas(request: Request, filtro: (o: ApiStockOrder) => boolean, pozo = leerEntregas()) {
  const u = new URL(request.url);
  const q = (u.searchParams.get('query') ?? '').toLowerCase();
  const mujeres = u.searchParams.get('isWomenShare');
  const semi = Number(u.searchParams.get('semiProductId')) || null;
  const saldo = u.searchParams.get('isOpenBalanceOnly') === 'true';
  const soloCompras = u.searchParams.get('isPurchaseOrderOnly') === 'true';
  const soloDisponible = u.searchParams.get('availableOnly') === 'true';
  const signo = u.searchParams.get('sort') === 'ASC' ? 1 : -1;
  const campo = u.searchParams.get('sortBy') === 'updateTimestamp' ? 'updateTimestamp' : u.searchParams.get('sortBy') === 'deliveryTime' ? 'deliveryTime' : 'productionDate';
  const todos = pozo
    .filter(filtro)
    .filter((o) => !q || nombreDe(o).includes(q))
    .filter((o) => mujeres === null || String(!!o.womenShare) === mujeres)
    .filter((o) => !semi || o.semiProduct?.id === semi)
    .filter((o) => !saldo || (o.balance ?? 0) > 0)
    .filter((o) => !soloCompras || o.orderType === 'PURCHASE_ORDER')
    .filter((o) => !soloDisponible || (o.availableQuantity ?? 0) > 0)
    .sort((a, b) => String((a as Record<string, unknown>)[campo] ?? '').localeCompare(String((b as Record<string, unknown>)[campo] ?? '')) * signo || ((a.id ?? 0) - (b.id ?? 0)) * signo);
  const desde = Number(u.searchParams.get('offset') ?? 0), cuantos = Number(u.searchParams.get('limit') ?? 20);
  return ok({ items: todos.slice(desde, desde + cuantos), count: todos.length, offset: desde, limit: cuantos });
}

const paginado = <T,>(items: T[]) => ok({ items, count: items.length, offset: 0, limit: items.length });
const sinSesion = () => error(401, 'UNAUTHORIZED', 'Unauthorized');
/** Doce períodos seguidos del tipo pedido (para el tablero simulado). */
const periodosSimulados = (tipo: 'DAY' | 'WEEK' | 'MONTH' | 'YEAR'): [string, number][] =>
  Array.from({ length: tipo === 'YEAR' ? 3 : 12 }, (_, i) =>
    tipo === 'YEAR' ? [String(2024 + i), 2024 + i] : tipo === 'MONTH' ? [String(((10 + i) % 12) + 1), 2025 + Math.floor((10 + i) / 12)] : tipo === 'WEEK' ? [String(30 + i), 2026] : [`2026-10-${String(10 + i).padStart(2, '0')}`, 2026],
  );

// Imagen de relleno generada al vuelo: así el modo simulado no depende de internet.
function imagen(clave: string) {
  const tonos: Record<string, [string, string]> = {
    'portada-fondo': ['#1f3527', '#3f6b4a'],
    cabecera: ['#2f5d3a', '#4f7d55'],
  };
  const [a, b] = tonos[clave] ?? ['#8a6a4a', '#c4a27a'];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/><path d="M0 470 C200 380 340 520 520 430 S760 380 800 420 V600 H0Z" fill="#000" opacity=".12"/></svg>`;
  return new HttpResponse(svg, { headers: { 'Content-Type': 'image/svg+xml' } });
}

export const manejadores = [
  // ---------- Vitrina pública ----------
  http.get('/api/public/product/label/:uid', async ({ params }) => {
    await delay(250);
    // Como el backend: una etiqueta inexistente o sin publicar responde 400, no 404.
    return params.uid === ETIQUETA_DEMO ? ok(etiqueta) : error(400, 'INVALID_REQUEST', 'Invalid label uid');
  }),
  http.get('/api/public/stock-order/:qrTag', async ({ params }) => {
    await delay(200);
    return params.qrTag === QR_DEMO ? ok(qr) : error(404, 'NOT_FOUND', 'QR tag not found');
  }),
  http.post('/api/public/product/label/feedback/:uid', async () => {
    await delay(400);
    return ok();
  }),
  http.post('/api/public/logRequest', async ({ request }) => {
    const b = (await request.json()) as { token?: string };
    // MSW intercepta dentro de la página: la petición no sale a la red. Se anota para las pruebas.
    const anotados = JSON.parse(sessionStorage.getItem('simulado.registros') ?? '[]') as unknown[];
    sessionStorage.setItem('simulado.registros', JSON.stringify([...anotados, b]));
    return b.token === 'token' ? ok() : error(400, 'INVALID_REQUEST', 'Invalid token');
  }),
  http.get('/api/public/document/:clave', ({ params }) => imagen(String(params.clave))),
  http.get('/api/common/document/:clave', ({ params }) => (conSesion() ? imagen(String(params.clave)) : sinSesion())),
  http.get('/api/common/image/:clave/:tamano?', ({ params }) => (conSesion() ? imagen(String(params.clave)) : sinSesion())),

  // ---------- Sesión ----------
  // Cuenta (registro, confirmación y contraseña), como el backend. Los códigos de los enlaces del
  // simulador: «codigo-valido» (cuenta que espera activación) y «codigo-activa» (abre la sesión).
  http.post('/api/user/register', async ({ request }) => {
    const b = (await request.json()) as { email: string; password: string; name: string; surname: string; language?: string };
    if (!b.password || b.password.length < 8 || b.password.length > 50) return error(400, 'VALIDATION_ERROR', 'Invalid password');
    if (leerCuentas().some((c) => c.email === b.email)) return error(400, 'INVALID_REQUEST', 'User already exists');
    guardarCuentas([...leerCuentas(), { id: siguienteId++, email: b.email, name: b.name, surname: b.surname, status: 'UNCONFIRMED', role: 'USER' }]);
    return ok();
  }),
  http.post('/api/user/confirm_email', async ({ request }) => {
    const { token } = (await request.json()) as { token: string };
    return token === 'codigo-valido' ? ok() : error(401, 'AUTH_ERROR', 'Invalid confirmation token');
  }),
  http.post('/api/user/request_reset_password', async ({ request }) => {
    const { email } = (await request.json()) as { email: string };
    const c = leerCuentas().find((x) => x.email === email);
    // Como el backend: sin cuenta no hay error; una cuenta sin confirmar o desactivada sí lo da.
    if (c && (c.status === 'UNCONFIRMED' || c.status === 'DEACTIVATED')) return error(400, 'INVALID_REQUEST', 'Invalid user status');
    return ok();
  }),
  http.post('/api/user/reset_password', async ({ request }) => {
    const { token, password } = (await request.json()) as { token: string; password: string };
    if (token !== 'codigo-valido' && token !== 'codigo-activa') return error(401, 'AUTH_ERROR', 'Invalid password reset token');
    if (!password || password.length < 8 || password.length > 50) return error(400, 'VALIDATION_ERROR', 'Invalid password');
    if (token === 'codigo-activa') sessionStorage.setItem(CLAVE_SESION, '1');
    return ok();
  }),
  http.post('/api/user/login', async ({ request }) => {
    await delay(300);
    const { username, password } = (await request.json()) as { username: string; password: string };
    if (username === 'demo@inatrace.local' && password === 'demo1234') {
      sessionStorage.setItem(CLAVE_SESION, '1');
      return ok();
    }
    return error(401, 'AUTH_ERROR', 'Invalid credentials');
  }),
  http.post('/api/user/logout', () => {
    sessionStorage.removeItem(CLAVE_SESION);
    return ok();
  }),
  http.post('/api/user/refresh_authentication', () => (conSesion() ? ok() : error(401, 'AUTH_ERROR', 'Invalid or expired refresh token'))),
  // El rol se puede cambiar en las pruebas (sessionStorage "simulado.rol") para ver lo de la administración.
  http.get('/api/user/profile', () => (conSesion() ? ok({ ...usuario, role: (sessionStorage.getItem(CLAVE_ROL) as ApiUserGet['role']) ?? usuario.role, ...(sessionStorage.getItem('simulado.sin-admin') ? { companyIdsAdmin: [] } : {}) }) : error(401, 'UNAUTHORIZED', 'Unauthorized'))),
  // ---------- Empresa y catálogos ----------
  http.get('/api/company/profile/:id/name', ({ params }) => (conSesion() ? ok({ id: Number(params.id), name: nombreEmpresa(Number(params.id)).name }) : sinSesion())),
  // La empresa demo es la completa; las demás (abiertas desde Administración), solo con el nombre.
  http.get('/api/company/profile/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const id = Number(params.id);
    return ok(id === EMPRESA_DEMO.id ? { ...leerEmpresa(), users: leerUsuarios() } : { id, name: nombreEmpresa(id).name, users: [], valueChains: [], documents: [], certifications: [] });
  }),
  // Solo confirma la cuenta activa con ese correo exacto; nunca una lista.
  http.get('/api/company/profile/:id/user-candidate', ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    if (!esAdministracion() && !administraDemo(Number(params.id))) return error(403, 'UNAUTHORIZED', "User doesn't have required permission!");
    const correo = (new URL(request.url).searchParams.get('email') ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return error(400, 'INVALID_REQUEST', 'A complete email address is required');
    return ok(leerCuentas().filter((c) => c.status === 'ACTIVE' && c.email?.toLowerCase() === correo).map(({ id, email, name, surname }) => ({ id, email, name, surname })));
  }),
  http.get('/api/company/profile/:id/users', () => (conSesion() ? ok(leerUsuarios()) : sinSesion())),
  // Como el backend: reemplaza los campos de la ficha; las cadenas solo si llegan; los usuarios van aparte.
  http.put('/api/company/profile', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const { users: _, language: __, ...e } = (await request.json()) as ApiCompanyUpdate;
    const antes = leerEmpresa();
    const valueChains = e.valueChains ? e.valueChains.map((c) => cadenasActivas.find((x) => x.id === c.id) ?? c) : antes.valueChains;
    const currency = monedas.find((m) => m.id === e.currency?.id);
    sessionStorage.setItem(CLAVE_EMPRESA, JSON.stringify({ ...e, id: antes.id, valueChains, currency, documents: (e.documents ?? []).map((d) => ({ ...d, id: d.id ?? siguienteId++ })) }));
    return ok();
  }),
  http.post('/api/company/execute/:accion', async ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    const a = (await request.json()) as ApiCompanyActionRequest;
    // Como el backend: la administración de la empresa también gestiona a sus personas.
    if (!esAdministracion() && !administraDemo(a.companyId)) return error(401, 'UNAUTHORIZED', "User doesn't have required permission!");
    const empresas = leerEmpresas();
    const conEstado = (id: number, status: EmpresaSimulada['status']) => guardarEmpresas(empresas.map((c) => (c.id === id ? { ...c, status } : c)));
    if (params.accion === 'ACTIVATE_COMPANY') return (conEstado(a.companyId, 'ACTIVE'), ok());
    if (params.accion === 'DEACTIVATE_COMPANY' || params.accion === 'MERGE_TO_COMPANY') {
      if (sessionStorage.getItem(CLAVE_ROL) !== 'SYSTEM_ADMIN') return error(401, 'UNAUTHORIZED', 'Regional admin not authorized!');
      if (params.accion === 'MERGE_TO_COMPANY' && empresas.find((c) => c.id === a.otherCompanyId)?.status !== 'ACTIVE') return error(400, 'INVALID_REQUEST', 'Merging to non-active company is impossible');
      return (conEstado(a.companyId, 'DEACTIVATED'), ok());
    }
    const lista = leerUsuarios();
    if (params.accion === 'ADD_USER_TO_COMPANY') {
      if (lista.some((u) => u.id === a.userId)) return error(400, 'INVALID_REQUEST', 'User already exists');
      const c = cuentasInstancia.find((u) => u.id === a.userId)!;
      guardarUsuarios([...lista, { ...c, companyRole: a.companyUserRole }]);
    } else if (params.accion === 'SET_USER_COMPANY_ROLE') {
      guardarUsuarios(lista.map((u) => (u.id === a.userId ? { ...u, companyRole: a.companyUserRole } : u)));
    } else if (params.accion === 'REMOVE_USER_FROM_COMPANY') {
      guardarUsuarios(lista.filter((u) => u.id !== a.userId));
    }
    return ok();
  }),
  // Monedas (Administración → Monedas): activas y desactivadas, con búsqueda por código o nombre.
  ...(['enabled', 'disabled'] as const).map((cuales) =>
    http.get(`/api/chain/currency-type/list/${cuales}`, ({ request }) => {
      const u = new URL(request.url);
      const q = (u.searchParams.get('query') ?? '').toLowerCase();
      return pagina(leerMonedas().filter((m) => (cuales === 'enabled') === !!m.enabled && `${m.code} ${m.label}`.toLowerCase().includes(q)).sort((a, b) => a.code.localeCompare(b.code)), u);
    }),
  ),
  ...(['enable', 'disable'] as const).map((accion) =>
    http.put(`/api/chain/currency-type/:id/${accion}`, ({ params }) => {
      const rol = sessionStorage.getItem(CLAVE_ROL);
      if (rol !== 'SYSTEM_ADMIN' && !(accion === 'enable' && rol === 'REGIONAL_ADMIN')) return error(403, 'UNAUTHORIZED', 'Forbidden');
      sessionStorage.setItem(CLAVE_MONEDAS, JSON.stringify(leerMonedas().map((m) => (m.id === Number(params.id) ? { ...m, enabled: accion === 'enable' } : m))));
      return ok();
    }),
  ),
  // Ajustes globales: con sesión se leen todos; sin sesión, solo los públicos.
  http.get('/api/common/globalSettings/:nombre', ({ params }) => (conSesion() ? ok({ value: leerAjustes()[String(params.nombre)]?.value }) : sinSesion())),
  http.get('/api/public/globalSettings/:nombre', ({ params }) => {
    const a = leerAjustes()[String(params.nombre)];
    return ok({ value: a?.isPublic ? a.value : undefined });
  }),
  http.post('/api/common/globalSettings/:nombre', async ({ request, params }) => {
    if (sessionStorage.getItem(CLAVE_ROL) !== 'SYSTEM_ADMIN') return error(403, 'UNAUTHORIZED', 'Forbidden');
    const b = (await request.json()) as { value?: string; isPublic?: boolean };
    sessionStorage.setItem(CLAVE_AJUSTES, JSON.stringify({ ...leerAjustes(), [String(params.nombre)]: { value: b.value, isPublic: !!b.isPublic } }));
    return ok();
  }),
  ...Object.entries(CATALOGOS_SIMULADOS).flatMap(([cat, { ruta, lista: rutaLista, plano }]) => {
    const lista = rutaLista ?? (ruta === '/api/product-type' ? ruta : `${ruta}/list`);
    const guardar = async (request: Request) => {
      if (!conSesion()) return sinSesion();
      const rol = sessionStorage.getItem(CLAVE_ROL);
      if (rol !== 'SYSTEM_ADMIN' && rol !== 'REGIONAL_ADMIN') return error(403, 'UNAUTHORIZED', 'Forbidden');
      const x = (await request.json()) as ItemSimulado;
      const l = leerCatalogo(cat);
      if (x.id && rol === 'REGIONAL_ADMIN') return error(401, 'UNAUTHORIZED', 'Regional admin not authorized!');
      // Como el backend: el inglés es obligatorio donde hay traducciones.
      const tr = x.translations as { language?: string }[] | undefined;
      if (tr && !tr.some((t) => t.language === 'EN')) return error(400, 'INVALID_REQUEST', 'English translation is required!');
      const id = x.id ?? siguienteId++;
      // Como el backend: las unidades referidas vuelven completas.
      const unidad = (u: unknown) => (u && (u as ItemSimulado).id ? leerCatalogo('unidades').find((y) => y.id === (u as ItemSimulado).id) ?? u : undefined);
      const semi = (sid: unknown) => leerCatalogo('semiproductos').find((y) => y.id === sid)?.name;
      const completo = cat === 'factores'
        ? { ...x, id, inputSemiProductName: semi(x.inputSemiProductId), outputSemiProductName: semi(x.outputSemiProductId) }
        : { ...x, id, measurementUnitType: unidad(x.measurementUnitType), underlyingMeasurementUnitType: unidad(x.underlyingMeasurementUnitType) };
      guardarCatalogo(cat, x.id ? l.map((y) => (y.id === id ? completo : y)) : [...l, completo]);
      return ok({ id });
    };
    return [
      // Como el backend: nombre, descripción y etiqueta en el idioma de la cabecera `language`, si hay traducción.
      http.get(lista, ({ request }) => {
        if (!conSesion()) return sinSesion();
        const idioma = request.headers.get('language');
        const traducidos =
          leerCatalogo(cat).map((x) => {
            const t = (x.translations as { language?: string; name?: string; description?: string; label?: string }[] | undefined)?.find((y) => y.language === idioma);
            if (!t) return x;
            return { ...x, ...(t.name ? { name: t.name, description: t.description } : {}), ...(t.label ? { label: t.label } : {}) };
          });
        return plano ? ok(traducidos) : paginado(traducidos);
      }),
      ...(ruta === '/api/product-type'
        ? [http.post(ruta, ({ request }) => guardar(request)), http.put(ruta, ({ request }) => guardar(request))]
        : [http.put(ruta, ({ request }) => guardar(request))]),
      http.delete(`${ruta}/:id`, ({ params, request }) => {
        if (sessionStorage.getItem(CLAVE_ROL) !== 'SYSTEM_ADMIN') return error(403, 'UNAUTHORIZED', 'Forbidden');
        // Los tipos de producto mandan el id en la consulta (el backend lo lee de ahí).
        const id = Number(ruta === '/api/product-type' ? new URL(request.url).searchParams.get('id') : params.id);
        if (enUsoInicial(cat, id)) return error(400, cat === 'certificaciones' ? 'INVALID_REQUEST' : 'VALIDATION_ERROR', 'Cannot delete an entry that is in use');
        guardarCatalogo(cat, leerCatalogo(cat).filter((x) => x.id !== id));
        return ok();
      }),
    ];
  }),
  http.get('/api/chain/value-chain/list', ({ request }) => {
    const u = new URL(request.url);
    const q = (u.searchParams.get('name') ?? '').toLowerCase(), estado = u.searchParams.get('valueChainStatus');
    const l = leerCadenas().filter((c) => (c.name ?? '').toLowerCase().includes(q) && (!estado || c.valueChainStatus === estado)).sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));
    return pagina(l.map(({ id, name, description, valueChainStatus, productType }) => ({ id, name, description, valueChainStatus, productType })), u);
  }),
  http.get('/api/chain/value-chain/:id', ({ params }) => {
    const c = leerCadenas().find((x) => x.id === Number(params.id));
    return c ? ok(c) : error(400, 'INVALID_REQUEST', 'Invalid value chain ID');
  }),
  http.put('/api/chain/value-chain', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const c = (await request.json()) as ApiValueChain;
    const rol = sessionStorage.getItem(CLAVE_ROL);
    if (rol !== 'SYSTEM_ADMIN' && rol !== 'REGIONAL_ADMIN') return error(403, 'UNAUTHORIZED', 'Forbidden');
    if (!c.productType?.id) return error(400, 'INVALID_REQUEST', 'Product type id must be specified');
    const lista = leerCadenas();
    if (c.id) {
      if (rol === 'REGIONAL_ADMIN') return error(401, 'UNAUTHORIZED', 'Regional admin not authorized!');
      const antes = lista.find((x) => x.id === c.id);
      if (!antes) return error(400, 'INVALID_REQUEST', 'Invalid value chain ID');
      if (antes.valueChainStatus === 'DISABLED') return error(400, 'INVALID_REQUEST', 'Selected value chain is disabled, editing is not permitted');
      guardarCadenas(lista.map((x) => (x.id === c.id ? completarCadena({ ...c, valueChainStatus: antes.valueChainStatus }) : x)));
      return ok({ id: c.id });
    }
    const nueva = completarCadena({ ...c, id: siguienteId++, valueChainStatus: 'ENABLED' });
    guardarCadenas([...lista, nueva]);
    return ok({ id: nueva.id });
  }),
  ...(['enable', 'disable'] as const).map((accion) =>
    http.post(`/api/chain/value-chain/:id/${accion}`, ({ params }) => {
      if (sessionStorage.getItem(CLAVE_ROL) !== 'SYSTEM_ADMIN') return error(403, 'UNAUTHORIZED', 'Forbidden');
      guardarCadenas(leerCadenas().map((x) => (x.id === Number(params.id) ? { ...x, valueChainStatus: accion === 'enable' ? 'ENABLED' : 'DISABLED' } : x)));
      return ok({ id: Number(params.id) });
    }),
  ),
  // Como el backend con H30 corregido: la cadena en uso se rechaza con 400 (antes, 500 genérico).
  http.delete('/api/chain/value-chain/:id', ({ params }) => {
    if (sessionStorage.getItem(CLAVE_ROL) !== 'SYSTEM_ADMIN') return error(403, 'UNAUTHORIZED', 'Forbidden');
    const id = Number(params.id);
    if (!leerCadenas().some((x) => x.id === id)) return error(400, 'INVALID_REQUEST', 'Invalid value chain ID');
    if (id === 1) return error(400, 'VALIDATION_ERROR', 'Cannot delete a value chain that is used by companies, facilities, processing actions or products');
    guardarCadenas(leerCadenas().filter((x) => x.id !== id));
    return ok();
  }),
  // La regional ve las cuentas sin desactivar (el backend además filtra por sus empresas).
  ...(['/api/user/admin/list', '/api/user/regional-admin/list'] as const).map((ruta) =>
    http.get(ruta, ({ request }) => {
      if (!conSesion()) return sinSesion();
      const u = new URL(request.url);
      const rol = sessionStorage.getItem(CLAVE_ROL);
      if (rol !== (ruta.includes('regional') ? 'REGIONAL_ADMIN' : 'SYSTEM_ADMIN')) return error(403, 'UNAUTHORIZED', 'Forbidden');
      const q = (u.searchParams.get('query') ?? '').toLowerCase(), estado = u.searchParams.get('status'), papel = u.searchParams.get('role');
      const l = leerCuentas()
        .filter((c) => `${c.name} ${c.surname} ${c.email}`.toLowerCase().includes(q) && (!estado || c.status === estado) && (!papel || c.role === papel))
        .filter((c) => !ruta.includes('regional') || c.status !== 'DEACTIVATED')
        .sort((a, b) => (a.surname ?? '').localeCompare(b.surname ?? ''));
      return pagina(l, u);
    }),
  ),
  http.get('/api/user/admin/profile/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const c = leerCuentas().find((x) => x.id === Number(params.id));
    if (!c) return error(400, 'INVALID_REQUEST', 'Invalid user ID');
    const enEmpresa = leerUsuarios().find((x) => x.id === c.id);
    return ok({ ...c, companyIds: enEmpresa ? [EMPRESA_DEMO.id] : [], companyIdsAdmin: enEmpresa?.companyRole === 'COMPANY_ADMIN' ? [EMPRESA_DEMO.id] : [] });
  }),
  http.put('/api/user/admin/profile', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const b = (await request.json()) as ApiAdminUserUpdate;
    guardarCuentas(leerCuentas().map((c) => (c.id === b.id ? { ...c, name: b.name, surname: b.surname, language: b.language } : c)));
    return ok();
  }),
  http.post('/api/user/admin/execute/:accion', async ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    const { id } = (await request.json()) as { id: number };
    if (id === usuario.id) return error(400, 'INVALID_REQUEST', 'Cannot change status/role for this user');
    const cuentas = leerCuentas();
    const r = accionCuenta(cuentas.find((c) => c.id === id)!, String(params.accion), sessionStorage.getItem(CLAVE_ROL) === 'REGIONAL_ADMIN');
    if (typeof r === 'string') return error(400, 'INVALID_REQUEST', r);
    guardarCuentas(cuentas.map((c) => (c.id === id ? r : c)));
    return ok();
  }),
  http.get('/api/company/:id/product-types', () => paginado(tiposProducto)),
  http.get('/api/company/associations/:id', () => paginado([{ id: 7, name: 'Asociación de Caficultores del Norte' }])),
  http.get('/api/common/countries', () => paginado(paises)),
  // Las activas salen del mismo estado que edita Administración → Catálogos.
  http.get('/api/chain/certification-type/active', () => ok(leerCatalogo('certificaciones').filter((x) => x.enabled !== false))),
  http.get('/api/chain/map-layer/active', () => ok(leerCatalogo('capas-mapa').filter((x) => x.enabled !== false))),

  // GIS de la institución. `simulado.gis` = 'no' prueba una instalación sin conexión.
  http.get('/api/chain/gis/status', () => ok(sessionStorage.getItem('simulado.gis') === 'no' ? { enabled: false, source: 'none' } : { enabled: true, source: 'simulado' })),
  http.get('/api/chain/gis/plots', ({ request }) => {
    if (!conSesion()) return sinSesion();
    const codigo = new URL(request.url).searchParams.get('producerCode') ?? '';
    return codigo === 'ERROR' ? error(400, 'INVALID_REQUEST', 'Producer belongs to another company') : ok(parcelasGis[codigo] ?? []);
  }),

  // Apagado salvo que la prueba lo encienda: es propio de una institución.
  http.get('/api/chain/producer-lookup/status', () => ok(sessionStorage.getItem('simulado.institucion') === 'si' ? { enabled: true, source: 'coffee-search' } : { enabled: false, source: 'none' })),
  http.get('/api/chain/producer-lookup', ({ request }) => {
    if (!conSesion()) return sinSesion();
    const codigo = new URL(request.url).searchParams.get('affiliateCode') ?? '';
    if (codigo === 'ERROR') return error(503, 'UPSTREAM_HTTP_ERROR', 'Coffee Search is not available');
    return productoresInstitucion[codigo] ? ok(productoresInstitucion[codigo]) : error(404, 'NOT_FOUND', 'No producer with that code');
  }),

  // ---------- Productores ----------
  http.get('/api/company/userCustomers/:companyId/plots', () => (conSesion() ? ok(parcelasDe(leerProductores().filter((p) => deTipo(p, 'FARMER')))) : sinSesion())),
  http.get('/api/company/userCustomers/:companyId/:type', ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    const u = new URL(request.url);
    const q = (u.searchParams.get('query') ?? '').toLowerCase();
    const por = u.searchParams.get('searchBy') === 'BY_SURNAME' ? 'surname' : 'name';
    const campo = ({ BY_ID: 'id', BY_SURNAME: 'surname' } as Record<string, 'id' | 'surname'>)[u.searchParams.get('sortBy') ?? ''] ?? 'name';
    const signo = u.searchParams.get('sort') === 'DESC' ? -1 : 1;
    const todos = leerProductores()
      .filter((p) => deTipo(p, String(params.type)))
      .filter((p) => !q || String(p[por] ?? '').toLowerCase().includes(q))
      .sort((a, b) => (String(a[campo]).localeCompare(String(b[campo]), 'es', { numeric: true })) * signo);
    const desde = Number(u.searchParams.get('offset') ?? 0), cuantos = Number(u.searchParams.get('limit') ?? 20);
    return ok({ items: todos.slice(desde, desde + cuantos), count: todos.length, offset: desde, limit: cuantos });
  }),
  http.get('/api/company/userCustomers/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const p = leerProductores().find((x) => x.id === Number(params.id));
    return p ? ok(p) : error(404, 'NOT_FOUND', 'Not found');
  }),
  http.post('/api/company/userCustomers/add/:companyId', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const nuevo = { ...((await request.json()) as ApiUserCustomer), id: siguienteId++ };
    nuevo.plots = (nuevo.plots ?? []).map((p) => ({ ...p, id: p.id ?? siguienteId++ }));
    guardarProductores([...leerProductores(), nuevo]);
    return ok(nuevo);
  }),
  http.put('/api/company/userCustomers/edit', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const p = (await request.json()) as ApiUserCustomer;
    p.plots = (p.plots ?? []).map((x) => ({ ...x, id: x.id ?? siguienteId++ }));
    guardarProductores(leerProductores().map((x) => (x.id === p.id ? p : x)));
    return ok(p);
  }),
  http.delete('/api/company/userCustomers/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    guardarProductores(leerProductores().filter((x) => x.id !== Number(params.id)));
    return ok();
  }),

  // ---------- Stock: entregas ----------
  http.get('/api/chain/facility/list/collecting/company/:id', () => (conSesion() ? paginado(activas().filter((f) => f.isCollectionFacility)) : sinSesion())),
  http.get('/api/chain/facility/list/company/:id/all', () => (conSesion() ? paginado(leerInstalaciones()) : sinSesion())),
  http.get('/api/chain/facility/list/company/:id', ({ request }) => {
    if (!conSesion()) return sinSesion();
    const semi = Number(new URL(request.url).searchParams.get('semiProductId')) || null;
    return paginado(activas().filter((f) => !semi || (f.facilitySemiProductList ?? []).some((s) => s.id === semi)));
  }),
  http.get('/api/chain/facility/:id/detail', ({ params }) => {
    const f = leerInstalaciones().find((x) => x.id === Number(params.id));
    return f ? ok(f) : error(404, 'NOT_FOUND', 'Not found');
  }),
  http.get('/api/chain/facility/:id', ({ params }) => {
    const f = leerInstalaciones().find((x) => x.id === Number(params.id));
    return f ? ok(f) : error(404, 'NOT_FOUND', 'Not found');
  }),
  // Como el backend: crea o reemplaza todo; el nombre visible es el de la traducción al idioma pedido.
  http.put('/api/chain/facility', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const f = (await request.json()) as ApiFacility;
    const idioma = request.headers.get('language') ?? 'EN';
    const nombre = f.translations?.find((t) => t.language === idioma)?.name ?? '';
    const tipo = tiposInstalacion.find((x) => x.id === f.facilityType?.id);
    const lista = leerInstalaciones();
    const id = f.id ?? siguienteId++;
    const nueva = { ...f, id, name: nombre, facilityType: tipo };
    guardarInstalaciones(f.id ? lista.map((x) => (x.id === f.id ? nueva : x)) : [...lista, nueva]);
    return ok({ id });
  }),
  http.put('/api/chain/facility/:id/:accion', ({ params }) => {
    if (!conSesion()) return sinSesion();
    if (params.accion !== 'activate' && params.accion !== 'deactivate') return error(404, 'NOT_FOUND', 'Not found');
    guardarInstalaciones(leerInstalaciones().map((x) => (x.id === Number(params.id) ? { ...x, deactivated: params.accion === 'deactivate' } : x)));
    return ok();
  }),
  // El beneficio (11) tiene entregas: como el backend, no se deja borrar.
  http.delete('/api/chain/facility/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    if (Number(params.id) === 11) return error(400, 'VALIDATION_ERROR', 'Cannot delete a facility that has stock orders');
    guardarInstalaciones(leerInstalaciones().filter((x) => x.id !== Number(params.id)));
    return ok();
  }),
  http.get('/api/company/:id/value-chains', () => (conSesion() ? paginado(leerEmpresa().valueChains ?? []) : sinSesion())),
  http.get('/api/chain/semi-product/list/by-value-chains', () => (conSesion() ? paginado(semiproductos) : sinSesion())),
  http.get('/api/final-product/company/:companyId', () => (conSesion() ? paginado(leerFinales()) : sinSesion())),
  http.get('/api/chain/semi-product/:id', ({ params }) => {
    const s = semiproductos.find((x) => x.id === Number(params.id));
    return s ? ok(s) : error(404, 'NOT_FOUND', 'Not found');
  }),
  // Todo el stock de una instalación: entregas (en sessionStorage) más los lotes ya procesados.
  http.get('/api/chain/stock-order/list/facility/:facilityId', ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    return listaEntregas(request, (o) => o.facility?.id === Number(params.facilityId), todoElStock());
  }),
  http.get('/api/chain/group-stock-order/list/facility/:facilityId', ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    const u = new URL(request.url);
    const semi = Number(u.searchParams.get('semiProductId')) || null;
    const soloCompras = u.searchParams.get('isPurchaseOrderOnly') === 'true';
    const soloDisponible = u.searchParams.get('availableOnly') === 'true';
    const items = agrupar(
      todoElStock()
        .filter((o) => o.facility?.id === Number(params.facilityId))
        .filter((o) => !semi || o.semiProduct?.id === semi)
        .filter((o) => !soloCompras || o.orderType === 'PURCHASE_ORDER')
        .filter((o) => !soloDisponible || (o.availableQuantity ?? 0) > 0),
    );
    const desde = Number(u.searchParams.get('offset') ?? 0), cuantos = Number(u.searchParams.get('limit') ?? 20);
    return ok({ items: items.slice(desde, desde + cuantos), count: items.length, offset: desde, limit: cuantos });
  }),
  http.get('/api/chain/stock-order/:id/aggregated-history', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const proceso = leerProcesos().find((p) => (p.targetStockOrders ?? []).some((o) => o.id === Number(params.id)));
    if (proceso) {
      const lote = proceso.targetStockOrders!.find((o) => o.id === Number(params.id))!;
      const origen = (proceso.inputTransactions ?? []).map((t) => todoElStock().find((o) => o.id === t.sourceStockOrder?.id)).filter(Boolean) as ApiStockOrder[];
      return ok({ stockOrder: lote, outputTransactions: [], timelineItems: [{ depth: 0, processingOrder: proceso }, { depth: 1, purchaseOrders: origen }] });
    }
    const pedido = leerEntregas().find((o) => o.id === Number(params.id));
    const h = pedido ? { stockOrder: pedido, outputTransactions: [], timelineItems: [{ purchaseOrders: [pedido] }] } : historiaDe(Number(params.id));
    return h ? ok(h) : error(404, 'NOT_FOUND', 'Not found');
  }),
  http.get('/api/chain/stock-order/:id/exportGeoData', ({ params }) => {
    const pedido = [...leerEntregas(), loteProcesado].find((o) => o.id === Number(params.id));
    const tiene = (pedido?.plots ?? []).some((p) => p.geoId);
    const cuerpo = tiene ? JSON.stringify({ type: 'FeatureCollection', features: [] }) : '';
    return new HttpResponse(cuerpo, { headers: { 'Content-Type': 'application/geo+json' } });
  }),
  http.get('/api/chain/stock-order/list/company/:companyId', ({ request }) => {
    if (!conSesion()) return sinSesion();
    const productor = Number(new URL(request.url).searchParams.get('farmerId')) || null;
    return listaEntregas(request, (o) => !productor || o.producerUserCustomer?.id === productor);
  }),
  http.get('/api/chain/stock-order/export/deliveries/company/:companyId', () =>
    new HttpResponse(new Blob(['simulado'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' } }),
  ),
  http.get('/api/chain/stock-order/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const o = [...todoElStock(), ...pedidos()].find((x) => x.id === Number(params.id));
    return o ? ok(o) : error(404, 'NOT_FOUND', 'Not found');
  }),
  http.put('/api/chain/stock-order', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const o = (await request.json()) as ApiStockOrder;
    if (!o.producerUserCustomer?.id) return error(400, 'INVALID_REQUEST', 'Producer user customer is required for purchase orders!');
    const lista = leerEntregas();
    const anterior = lista.find((x) => x.id === o.id);
    const guardada = recalcular({ ...o, id: o.id ?? siguienteId++, paid: anterior?.paid, availableQuantity: undefined });
    guardarEntregas(anterior ? lista.map((x) => (x.id === guardada.id ? guardada : x)) : [...lista, guardada]);
    return ok({ id: guardada.id });
  }),
  http.post('/api/chain/stock-order/bulk-purchase', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const p = (await request.json()) as ApiPurchaseOrder;
    const nuevas = (p.farmers ?? []).map((f) =>
      recalcular({ ...f, id: siguienteId++, orderType: 'PURCHASE_ORDER', facility: p.facility, productionDate: p.productionDate, creatorId: p.creatorId, currency: p.currency, preferredWayOfPayment: p.preferredWayOfPayment, representativeOfProducerUserCustomer: p.representativeOfProducerUserCustomer, availableQuantity: undefined }),
    );
    guardarEntregas([...leerEntregas(), ...nuevas]);
    return ok({ ...p, farmers: (p.farmers ?? []).map((f, i) => ({ ...f, id: nuevas[i]!.id })) });
  }),
  http.delete('/api/chain/stock-order/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    guardarEntregas(leerEntregas().filter((x) => x.id !== Number(params.id)));
    return ok();
  }),

  // ---------- Stock: procesamiento ----------
  http.get('/api/chain/processing-action/list/company/:id', ({ request }) => {
    if (!conSesion()) return sinSesion();
    const u = new URL(request.url);
    const tipo = u.searchParams.get('actionType');
    const soloFinales = u.searchParams.get('onlyFinalProducts') === 'true';
    return paginado(leerAcciones().filter((a) => (!tipo || a.type === tipo) && (!soloFinales || (a.inputFinalProduct && a.outputFinalProduct))));
  }),
  http.get('/api/chain/processing-action/:id/detail', ({ params }) => {
    const a = leerAcciones().find((x) => x.id === Number(params.id));
    return a ? ok(a) : error(404, 'NOT_FOUND', 'Not found');
  }),
  http.get('/api/chain/processing-action/:id', ({ params }) => {
    const a = leerAcciones().find((x) => x.id === Number(params.id));
    return a ? ok(a) : error(404, 'NOT_FOUND', 'Not found');
  }),
  // Como el backend: exige la traducción al inglés y el nombre visible es el del idioma pedido.
  http.put('/api/chain/processing-action', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const a = (await request.json()) as ApiProcessingAction;
    if (!a.translations?.some((t) => t.language === 'EN' && t.name != null && t.description != null)) return error(400, 'INVALID_REQUEST', 'English translation is required!');
    const idioma = request.headers.get('language') ?? 'EN';
    const t = a.translations.find((x) => x.language === idioma);
    const id = a.id ?? siguienteId++;
    const nueva = { ...a, id, name: t?.name ?? '', description: t?.description ?? '' };
    const lista = leerAcciones();
    guardarAcciones(a.id ? lista.map((x) => (x.id === a.id ? nueva : x)) : [...lista, nueva]);
    return ok({ id });
  }),
  // La plantilla de pedido (24) ya tiene órdenes: como el backend, no se puede borrar (falla con 500).
  http.delete('/api/chain/processing-action/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    if (Number(params.id) === 24) return error(500, 'ERROR', 'Unexpected API error');
    guardarAcciones(leerAcciones().filter((x) => x.id !== Number(params.id)));
    return ok();
  }),
  http.get('/api/chain/processing-evidence-field/list/by-value-chains', () => paginado(camposEvidencia)),
  // ---------- Productos ----------
  http.get('/api/product/list', ({ request }) => {
    if (!conSesion()) return sinSesion();
    const q = (new URL(request.url).searchParams.get('name') ?? '').toLowerCase();
    return paginado(leerProductos().filter((p) => p.name.toLowerCase().includes(q)).map((p) => ({ id: p.id, name: p.name, photoStorageId: p.photo?.storageKey })));
  }),
  http.get('/api/product/admin/list', () => (conSesion() ? paginado(leerProductos().map((p) => ({ id: p.id, name: p.name, photoStorageId: p.photo?.storageKey }))) : sinSesion())),
  http.get('/api/product/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const p = leerProductos().find((x) => x.id === Number(params.id));
    return p ? ok({ ...p, labels: etiquetasDe(p.id) }) : error(400, 'INVALID_REQUEST', 'Invalid product id');
  }),
  http.post('/api/product/create', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const p = (await request.json()) as ApiProduct;
    if (!p.company?.id) return error(400, 'INVALID_REQUEST', 'Company ID is required');
    const nuevo: ApiProduct = { ...p, id: siguienteId++, company: EMPRESA_DEMO, valueChain: { id: p.valueChain?.id, name: 'Café' }, associatedCompanies: [{ company: EMPRESA_DEMO, type: 'OWNER' }], labels: [] };
    guardarProductos([...leerProductos(), nuevo]);
    return ok({ id: nuevo.id });
  }),
  http.put('/api/product/', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const p = (await request.json()) as ApiProduct;
    const actual = leerProductos().find((x) => x.id === p.id);
    if (!actual) return error(400, 'INVALID_REQUEST', 'Invalid product id');
    // Como la versión actual: edita la empresa dueña (o la administración).
    if (!esAdministracion() && !(actual.associatedCompanies ?? []).some((a) => a.type === 'OWNER' && a.company?.id === EMPRESA_DEMO.id)) return error(403, 'UNAUTHORIZED', 'Invalid product id or forbidden');
    // Las empresas asociadas solo las cambia la administración; el backend ignora el resto.
    const asociadas = esAdministracion() && p.associatedCompanies
      ? p.associatedCompanies.map((a) => ({ type: a.type, company: empresasInstancia.find((c) => c.id === a.company?.id) ?? { id: a.company?.id } }))
      : actual.associatedCompanies;
    const acuerdos = (p.dataSharingAgreements ?? []).map((d) => ({ ...d, id: d.id ?? siguienteId++ }));
    guardarProductos(leerProductos().map((x) => (x.id === p.id ? { ...p, associatedCompanies: asociadas, dataSharingAgreements: acuerdos } : x)));
    return ok();
  }),
  http.delete('/api/product/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    // Como el backend con la revisión de H25: los productos finales no se borran con el producto.
    if (leerFinales().some((f) => f.product?.id === Number(params.id))) return error(400, 'VALIDATION_ERROR', 'Cannot delete a product that has final products');
    guardarProductos(leerProductos().filter((x) => x.id !== Number(params.id)));
    // Como el backend con H25: las entradas de la base de conocimiento se borran con el producto.
    guardarConocimiento(leerConocimiento().filter((x) => x.productId !== Number(params.id)));
    return ok();
  }),
  // ---------- Etiquetas ----------
  http.get('/api/product/:id/labels', ({ params }) => (conSesion() ? ok(etiquetasDe(Number(params.id))) : sinSesion())),
  http.post('/api/product/label/create', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const e = (await request.json()) as ApiProductLabel;
    if (!e.language) return error(400, 'VALIDATION_ERROR', 'Label language is required');
    const producto = leerProductos().find((x) => x.id === e.productId);
    if (!producto) return error(400, 'INVALID_REQUEST', 'Invalid product id');
    const id = siguienteId++;
    guardarEtiquetas([...leerEtiquetas(), { etiqueta: { ...e, id, uuid: `etiqueta-${id}`, status: 'UNPUBLISHED' }, contenido: contenidoDe(producto), medios: [] }]);
    return ok({ id });
  }),
  http.get('/api/product/label/content/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const x = leerEtiquetas().find((y) => y.etiqueta.id === Number(params.id));
    return x ? ok({ ...x.contenido, labelId: x.etiqueta.id }) : error(400, 'INVALID_REQUEST', 'Invalid label id');
  }),
  http.get('/api/product/label/:id/documents', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const x = leerEtiquetas().find((y) => y.etiqueta.id === Number(params.id));
    return x ? ok(mediosEmpresa.map((m) => ({ ...m, active: x.medios.includes(m.id!) }))) : error(400, 'INVALID_REQUEST', 'Invalid label id');
  }),
  http.get('/api/product/label/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const x = leerEtiquetas().find((y) => y.etiqueta.id === Number(params.id));
    return x ? ok(x.etiqueta) : error(400, 'INVALID_REQUEST', 'Invalid label id');
  }),
  http.put('/api/product/label', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const e = (await request.json()) as ApiProductLabel;
    guardarEtiquetas(leerEtiquetas().map((x) => (x.etiqueta.id === e.id ? { ...x, etiqueta: { ...x.etiqueta, title: e.title, fields: e.fields } } : x)));
    return ok();
  }),
  http.put('/api/product/label/content', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const c = (await request.json()) as ApiProductLabelContent;
    guardarEtiquetas(leerEtiquetas().map((x) => (x.etiqueta.id === c.labelId ? { ...x, contenido: { ...c, company: x.contenido.company } } : x)));
    return ok();
  }),
  http.put('/api/product/label/:id/documents', async ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    const docs = (await request.json()) as ApiProductLabelCompanyDocument[];
    guardarEtiquetas(leerEtiquetas().map((x) => (x.etiqueta.id === Number(params.id) ? { ...x, medios: docs.filter((d) => d.active).map((d) => d.id!) } : x)));
    return ok();
  }),
  http.post('/api/product/label/execute/:accion', async ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    const { id } = (await request.json()) as { id: number };
    const status = params.accion === 'PUBLISH_LABEL' ? 'PUBLISHED' : 'UNPUBLISHED';
    guardarEtiquetas(leerEtiquetas().map((x) => (x.etiqueta.id === id ? { ...x, etiqueta: { ...x.etiqueta, status } } : x)));
    return ok();
  }),
  http.delete('/api/product/label/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    guardarEtiquetas(leerEtiquetas().filter((x) => x.etiqueta.id !== Number(params.id)));
    return ok();
  }),
  // ---------- Base de conocimiento ----------
  http.get('/api/product/knowledgeBlog/list/:productId', ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    const u = new URL(request.url);
    const tipo = u.searchParams.get('type');
    const base = ({ id, type, title, date, youtubeUrl }: EntradaSimulada) => ({ id, type, title, date, youtubeUrl });
    return pagina(leerConocimiento().filter((e) => e.productId === Number(params.productId) && (!tipo || e.type === tipo)).sort((a, b) => b.id! - a.id!).map(base), u);
  }),
  http.get('/api/product/knowledgeBlog/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const e = leerConocimiento().find((x) => x.id === Number(params.id));
    if (!e) return error(400, 'INVALID_REQUEST', 'Invalid id');
    const { productId: _, ...entrada } = e;
    return ok(entrada);
  }),
  http.post('/api/product/knowledgeBlog/:productId', async ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    const e = (await request.json()) as ApiKnowledgeBlog;
    guardarConocimiento([...leerConocimiento(), { ...e, documents: e.documents ?? [], id: siguienteId++, productId: Number(params.productId) }]);
    return ok();
  }),
  // Como el backend: el tema no cambia y los documentos se reemplazan solo si llegan.
  http.put('/api/product/knowledgeBlog', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const e = (await request.json()) as ApiKnowledgeBlog;
    guardarConocimiento(leerConocimiento().map((x) => (x.id === e.id ? { ...x, title: e.title, summary: e.summary, content: e.content, date: e.date, youtubeUrl: e.youtubeUrl, documents: e.documents ?? x.documents } : x)));
    return ok();
  }),
  http.delete('/api/product/knowledgeBlog/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    guardarConocimiento(leerConocimiento().filter((x) => x.id !== Number(params.id)));
    return ok();
  }),
  // ---------- Lotes, opiniones y estadísticas de una etiqueta ----------
  http.get('/api/product/label/:id/batches', ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    const u = new URL(request.url);
    const numero = (u.searchParams.get('number') ?? '').toLowerCase();
    return pagina(leerLotes().filter((l) => l.labelId === Number(params.id) && (l.number ?? '').toLowerCase().startsWith(numero)).sort((a, b) => b.id! - a.id!), u);
  }),
  http.post('/api/product/label_batch/create', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const l = (await request.json()) as ApiProductLabelBatch;
    const id = siguienteId++;
    guardarLotes([...leerLotes(), { ...l, id }]);
    return ok({ id });
  }),
  http.put('/api/product/label_batch', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const l = (await request.json()) as ApiProductLabelBatch;
    guardarLotes(leerLotes().map((x) => (x.id === l.id ? { ...x, ...l, labelId: x.labelId } : x)));
    return ok();
  }),
  http.delete('/api/product/label_batch/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    guardarLotes(leerLotes().filter((x) => x.id !== Number(params.id)));
    return ok();
  }),
  http.get('/api/product/label/:id/feedback/list', ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    const u = new URL(request.url);
    const tipo = u.searchParams.get('type');
    return pagina(leerOpiniones().filter((o) => o.labelId === Number(params.id) && (!tipo || o.type === tipo)).sort((a, b) => b.id! - a.id!), u);
  }),
  http.delete('/api/product/label/feedback/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    sessionStorage.setItem(CLAVE_OPINIONES, JSON.stringify(leerOpiniones().filter((o) => o.id !== Number(params.id))));
    return ok();
  }),
  http.get('/api/product/label/analytics/:uid', ({ params }) => (conSesion() ? ok(params.uid === 'etiqueta-tienda' ? estadisticasDemo : { visits: 0 }) : sinSesion())),
  // Como el backend: por comienzo del nombre y por estado, ordenadas por nombre.
  ...(['/api/company/list', '/api/company/admin/list'] as const).map((ruta) =>
    http.get(ruta, ({ request }) => {
      if (!conSesion()) return sinSesion();
      const u = new URL(request.url);
      if (ruta.includes('admin') && sessionStorage.getItem(CLAVE_ROL) !== 'SYSTEM_ADMIN') return error(403, 'UNAUTHORIZED', 'Forbidden');
      const q = (u.searchParams.get('name') ?? '').toLowerCase(), estado = u.searchParams.get('status');
      const l = leerEmpresas().filter((c) => c.name.toLowerCase().startsWith(q) && (!estado || c.status === estado)).sort((a, b) => a.name.localeCompare(b.name));
      return pagina(l, u);
    }),
  ),
  http.post('/api/company/create', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const c = (await request.json()) as ApiCompany;
    const nueva = { id: siguienteId++, name: c.name ?? '', status: 'REGISTERED' as const };
    guardarEmpresas([...leerEmpresas(), nueva]);
    return ok({ id: nueva.id });
  }),
  http.get('/api/product/:producto/finalProduct/list', ({ params }) => (conSesion() ? paginado(leerFinales().filter((f) => f.product?.id === Number(params.producto))) : sinSesion())),
  http.put('/api/product/:producto/finalProduct', async ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    const f = (await request.json()) as ApiFinalProduct;
    if (!f.name || !f.description || !f.measurementUnitType?.id) return error(400, 'INVALID_REQUEST', 'Final product name needs to be provided.');
    const producto = leerProductos().find((x) => x.id === Number(params.producto));
    const completo: ApiFinalProduct = {
      ...f,
      id: f.id ?? siguienteId++,
      product: { id: producto?.id, name: producto?.name ?? '' },
      measurementUnitType: unidadesMedida.find((u) => u.id === f.measurementUnitType?.id),
      labels: (f.labels ?? []).map((l) => (producto?.labels ?? []).find((x) => x.id === l.id) ?? l),
    };
    guardarFinales(f.id ? leerFinales().map((x) => (x.id === f.id ? completo : x)) : [...leerFinales(), completo]);
    return ok({ id: completo.id });
  }),
  http.delete('/api/product/:producto/finalProduct/:final', ({ params }) => {
    if (!conSesion()) return sinSesion();
    guardarFinales(leerFinales().filter((x) => x.id !== Number(params.final)));
    return ok();
  }),
  http.post('/api/common/image', () => ok({ id: siguienteId++, storageKey: 'imagen-' + siguienteId, name: 'foto.jpg', contentType: 'image/jpeg', size: 2048 })),
    http.get('/api/product/:producto/finalProduct/:final/labels', ({ params }) =>
    Number(params.final) === productoFinalQr.id ? ok([{ id: 1, productId: 1, uuid: ETIQUETA_DEMO, title: 'Vitrina de ejemplo', language: 'ES', status: 'PUBLISHED' }]) : ok([]),
  ),
  http.get('/api/chain/processing-evidence-type/list/by-value-chains', () => paginado(tiposEvidencia)),
  http.get('/api/chain/stock-order/list/facility/:facilityId/available', ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    const u = new URL(request.url);
    const semi = Number(u.searchParams.get('semiProductId')) || null;
    const lote = (u.searchParams.get('internalLotName') ?? '').toLowerCase();
    const items = todoElStock().filter(
      (o) => o.facility?.id === Number(params.facilityId) && (!semi || o.semiProduct?.id === semi) && (o.availableQuantity ?? 0) > 0 &&
        (!lote || `${o.identifier ?? ''} ${o.internalLotNumber ?? ''}`.toLowerCase().includes(lote)),
    );
    return paginado(items);
  }),
  http.get('/api/chain/stock-order/:id/processing-order', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const p = leerProcesos().find((x) => (x.targetStockOrders ?? []).some((o) => o.id === Number(params.id)));
    return p ? ok(p) : error(404, 'NOT_FOUND', 'Not found');
  }),
  http.put('/api/chain/processing-order', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const p = (await request.json()) as ApiProcessingOrder;
    const accion = leerAcciones().find((a) => a.id === p.processingAction?.id);
    const esPedido = accion?.type === 'SHIPMENT';
    // Un pedido nace sin entradas: las pone el proveedor después.
    if (!esPedido && !(p.inputTransactions ?? []).length) return error(400, 'INVALID_REQUEST', 'At least one input Transaction has to be provided!');
    const procesos = leerProcesos();
    const anterior = procesos.find((x) => x.id === p.id);
    // Se devuelve lo que la versión anterior tomaba y se descuenta lo nuevo (lo pendiente de un pedido aún no se toma).
    for (const t of anterior?.inputTransactions ?? []) if (t.status !== 'PENDING' || !esPedido) ajustarDisponible(t.sourceStockOrder!.id!, t.outputQuantity ?? 0);
    const transacciones = (p.inputTransactions ?? []).map((t) => ({ ...t, id: t.id ?? siguienteId++, sourceFacility: instalaciones.find((f) => f.id === todoElStock().find((o) => o.id === t.sourceStockOrder?.id)?.facility?.id) }));
    for (const t of transacciones) if (!esPedido || t.status !== 'PENDING') ajustarDisponible(t.sourceStockOrder!.id!, -(t.outputQuantity ?? 0));
    const guardada: ApiProcessingOrder = {
      ...p,
      id: p.id ?? siguienteId++,
      processingAction: accion,
      inputTransactions: transacciones,
      targetStockOrders: (p.targetStockOrders ?? []).map((o) => {
        const id = o.id ?? siguienteId++;
        const semi = semiDe(o.semiProduct?.id);
        const qr = accion?.type === 'GENERATE_QR_CODE' ? { qrCodeTag: o.qrCodeTag ?? crypto.randomUUID(), qrCodeTagFinalProduct: accion.qrCodeForFinalProduct } : {};
        const enLaOrden = esPedido ? (anterior?.targetStockOrders ?? []).find((x) => x.id === id) : undefined;
        const lugar = (x?: { id?: number }) => [...instalaciones, instalacionVecina].find((f) => f.id === x?.id) ?? x;
        const cantidades = esPedido
          ? { fulfilledQuantity: enLaOrden?.fulfilledQuantity ?? 0, availableQuantity: enLaOrden?.availableQuantity ?? 0, quoteFacility: lugar(o.quoteFacility) as ApiStockOrder['quoteFacility'], quoteCompany: (lugar(o.quoteFacility) as ApiStockOrder['quoteFacility'])?.company }
          : { availableQuantity: o.totalQuantity, fulfilledQuantity: o.totalQuantity };
        return { ...o, ...qr, ...cantidades, id, semiProduct: semi ?? o.semiProduct, measureUnitType: semi?.measurementUnitType ?? o.measureUnitType, facility: lugar(o.facility) as ApiStockOrder['facility'], lotPrefix: accion?.prefix };
      }),
    };
    guardarProcesos(anterior ? procesos.map((x) => (x.id === guardada.id ? guardada : x)) : [...procesos, guardada]);
    return ok({ id: guardada.id });
  }),
  http.delete('/api/chain/processing-order/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const p = leerProcesos().find((x) => x.id === Number(params.id));
    if (!p) return error(404, 'NOT_FOUND', 'Not found');
    for (const t of p.inputTransactions ?? []) if (t.status === 'EXECUTED' || !t.status) ajustarDisponible(t.sourceStockOrder!.id!, t.outputQuantity ?? 0);
    guardarProcesos(leerProcesos().filter((x) => x.id !== p.id));
    return ok();
  }),
  http.post('/api/common/document', async ({ request }) => {
    const archivo = (await request.formData()).get('file');
    const nombre = archivo instanceof File ? archivo.name : 'documento.pdf';
    const id = siguienteId++;
    nombresDocumento.set(id, nombre);
    return ok({ id, storageKey: 'doc-' + siguienteId, name: nombre, contentType: archivo instanceof File ? archivo.type : 'application/pdf', size: 1024 });
  }),

  // ---------- Importación de productores (como la 3.0.0-rc.2) ----------
  // Según el nombre del archivo: «kobo…» pide elegir la columna de una hoja de parcelas; «errores…»
  // devuelve un error de geodatos; cualquier otro importa uno nuevo y trae dos ya existentes.
  http.post('/api/company/userCustomers/import/farmers/:companyId/:documentId', ({ request, params }) => {
    if (!conSesion()) return sinSesion();
    const nombre = nombresDocumento.get(Number(params.documentId)) ?? '';
    const kobo = new URL(request.url).searchParams.getAll('koboSelections');
    if (/kobo/i.test(nombre) && !kobo.length) {
      return HttpResponse.json({ unresolvedKoboSheets: { '2:parcelas': ['_index', '_parent_index', 'Polígono de la parcela', 'Nombre de la parcela'] }, validationErrors: [] });
    }
    if (/errores/i.test(nombre)) {
      return HttpResponse.json({ successful: 0, duplicates: [], validationErrors: [{ rowIndex: 7, columnValidationErrors: [{ cellAddress: 'AH7', errorType: 'INVALID_GEODATA' }] }] });
    }
    return HttpResponse.json({ successful: 1, validationErrors: [], duplicates: duplicadosDeImportacion() });
  }),
  http.post('/api/company/userCustomers/import/farmers/:companyId/:documentId/confirm-plots', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const elegido = (await request.json()) as ApiUserCustomer;
    guardarProductores(leerProductores().map((x) => (x.name === elegido.name && x.surname === elegido.surname
      ? { ...x, plots: [...(x.plots ?? []), ...(elegido.plots ?? []).map((pl) => ({ ...pl, id: siguienteId++ }))] } : x)));
    return ok();
  }),
  http.post('/api/company/userCustomers/import/farmers/:companyId/:documentId/create-separate', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const elegido = (await request.json()) as ApiUserCustomer;
    guardarProductores([...leerProductores(), { ...elegido, id: siguienteId++, type: 'FARMER' }]);
    return ok();
  }),

  // ---------- Stock: órdenes entre empresas ----------
  http.get('/api/chain/stock-order/list/company/:companyId/orders-for-customers', ({ request }) => {
    if (!conSesion()) return sinSesion();
    const u = new URL(request.url);
    const inst = Number(u.searchParams.get('facilityId')) || null;
    const abiertas = u.searchParams.get('openOnly') === 'true';
    return paginado(pedidos().filter((o) => instalaciones.some((f) => f.id === o.facility?.id) && (!inst || o.facility?.id === inst) && (!abiertas || (o.fulfilledQuantity ?? 0) < (o.totalQuantity ?? 0))));
  }),
  http.get('/api/chain/stock-order/list/company/:companyId/quote-orders', ({ request }) => {
    if (!conSesion()) return sinSesion();
    const u = new URL(request.url);
    const inst = Number(u.searchParams.get('facilityId')) || null;
    const abiertas = u.searchParams.get('openOnly') === 'true';
    return paginado(pedidos().filter((o) => instalaciones.some((f) => f.id === o.quoteFacility?.id) && (!inst || o.quoteFacility?.id === inst) && (!abiertas || (o.fulfilledQuantity ?? 0) < (o.totalQuantity ?? 0))));
  }),
  http.get('/api/chain/facility/list/company/:id/available-selling', ({ request }) => {
    if (!conSesion()) return sinSesion();
    const u = new URL(request.url);
    const semi = Number(u.searchParams.get('semiProductId')) || null;
    const final = Number(u.searchParams.get('finalProductId')) || null;
    const vende = (!semi || (instalacionVecina.facilitySemiProductList ?? []).some((x) => x.id === semi)) && (!final || (instalacionVecina.facilityFinalProducts ?? []).some((x) => x.id === final));
    return paginado(vende ? [instalacionVecina] : []);
  }),
  http.get('/api/company/companyCustomers/list/:companyId', () => (conSesion() ? paginado(leerClientes()) : sinSesion())),
  http.post('/api/company/companyCustomers', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const c = { ...((await request.json()) as ApiCompanyCustomer), id: siguienteId++ };
    guardarClientes([...leerClientes(), c]);
    return ok(c);
  }),
  http.put('/api/company/companyCustomers', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const c = (await request.json()) as ApiCompanyCustomer;
    guardarClientes(leerClientes().map((x) => (x.id === c.id ? c : x)));
    return ok(c);
  }),
  // El primer cliente ya tiene pedidos: como el backend, no se puede borrar (falla con 500).
  http.delete('/api/company/companyCustomers/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    if (Number(params.id) === clientes[0]?.id) return error(500, 'ERROR', 'Unexpected API error');
    guardarClientes(leerClientes().filter((x) => x.id !== Number(params.id)));
    return ok();
  }),
  // Pedido de un cliente: cada ítem es un procesamiento de envío sin entradas (como el backend).
  http.post('/api/chain/product-order', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const p = (await request.json()) as import('@/api/gen/types.gen').ApiProductOrder;
    if (!p.orderId?.trim()) return error(400, 'VALIDATION_ERROR', 'Order ID is required');
    if (!p.customer?.id) return error(400, 'VALIDATION_ERROR', 'Customer is required');
    if (!(p.items ?? []).length) return error(400, 'VALIDATION_ERROR', 'At least one Stock order is requried');
    const cliente = clientes.find((c) => c.id === p.customer!.id);
    const nuevos = (p.items ?? []).map((o): ApiProcessingOrder => {
      const accion = leerAcciones().find((a) => a.id === o.processingOrder?.processingAction?.id);
      const quote = [instalacionVecina].find((f) => f.id === o.quoteFacility?.id);
      return {
        id: siguienteId++,
        processingDate: o.productionDate,
        processingAction: accion,
        inputTransactions: [],
        targetStockOrders: [{
          ...o, id: siguienteId++, processingOrder: undefined, consumerCompanyCustomer: cliente, finalProduct: accion?.inputFinalProduct, measureUnitType: accion?.inputFinalProduct?.measurementUnitType,
          facility: instalaciones.find((f) => f.id === o.facility?.id), quoteFacility: quote, quoteCompany: quote?.company,
        }],
      };
    });
    guardarProcesos([...leerProcesos(), ...nuevos]);
    return ok({ id: siguienteId++ });
  }),
  http.get('/api/chain/transaction/list/input/stock-order/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const p = leerProcesos().find((x) => (x.targetStockOrders ?? []).some((o) => o.id === Number(params.id)));
    return paginado(p?.inputTransactions ?? []);
  }),
  http.put('/api/chain/transaction/:id/:accion', async ({ params, request }) => {
    if (!conSesion()) return sinSesion();
    const id = Number(params.id);
    const aprobar = params.accion === 'approve';
    const cuerpo = aprobar ? null : ((await request.json()) as { rejectComment?: string });
    const tx = leerProcesos().flatMap((p) => p.inputTransactions ?? []).find((t) => t.id === id);
    if (!tx) return error(404, 'NOT_FOUND', 'Not found');
    // Al aprobar, el envío sale del stock del proveedor.
    if (aprobar) ajustarDisponible(tx.sourceStockOrder!.id!, -(tx.outputQuantity ?? 0));
    guardarProcesos(
      leerProcesos().map((p) => {
        if (!(p.inputTransactions ?? []).some((t) => t.id === id)) return p;
        const cantidad = aprobar ? (tx.outputQuantity ?? 0) : 0;
        return {
          ...p,
          inputTransactions: p.inputTransactions!.map((t) => (t.id === id ? { ...t, status: aprobar ? 'EXECUTED' : 'CANCELED', rejectComment: cuerpo?.rejectComment } : t)),
          targetStockOrders: p.targetStockOrders!.map((o) => ({ ...o, fulfilledQuantity: (o.fulfilledQuantity ?? 0) + cantidad, availableQuantity: (o.availableQuantity ?? 0) + cantidad })),
        };
      }),
    );
    return ok();
  }),

  // ---------- Stock: Beyco ----------
  // El código de autorización simulado se cambia por un token; las ofertas enviadas quedan en la sesión.
  http.get('/api/chain/beyco-order/company/:id/token', ({ request }) => {
    if (!conSesion()) return sinSesion();
    const code = new URL(request.url).searchParams.get('authCode');
    return code ? ok({ accessToken: 'token-beyco-simulado', tokenType: 'Bearer', expiresIn: 3600, refreshToken: 'renovar-simulado', scope: ['Offer:Create'] }) : error(400, 'INVALID_REQUEST', 'authCode');
  }),
  http.get('/api/chain/beyco-order/company/:id/token/refresh', () => (conSesion() ? ok({ accessToken: 'token-beyco-renovado', tokenType: 'Bearer', expiresIn: 3600, refreshToken: 'renovar-simulado' }) : sinSesion())),
  http.get('/api/chain/beyco-order/company/:id/fields', ({ request }) => {
    if (!conSesion()) return sinSesion();
    const ids = new URL(request.url).searchParams.getAll('id').map(Number);
    const lotes = todoElStock().filter((o) => ids.includes(o.id!));
    if (!lotes.length) return error(400, 'INVALID_REQUEST', 'Invalid StockOrder ID');
    // Como BeycoOrderService: el puerto sale de la instalación del primer lote; cada lote es un café.
    return ok({
      privacy: 'Public',
      portOfExport: { address: 'Huehuetenango, Huehuetenango', country: 'Guatemala', latitude: 15.3197, longitude: -91.4714 },
      offerCoffees: lotes.map((o) => ({
        coffee: {
          name: o.internalLotNumber,
          harvestAt: (o.productionDate ?? '2026-10-14') + 'T00:00:00Z',
          minScreenSize: 15, maxScreenSize: 16, cuppingScore: 84,
          qualitySegments: [{ type: 'Specialty' }], grades: [{ type: 'ShgShb' }], certificates: [{ type: 'Organic' }],
        },
      })),
    });
  }),
  http.post('/api/chain/beyco-order/company/:id/order', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    if (!request.headers.get('X-Beyco-Token')) return error(400, 'INVALID_REQUEST', 'X-Beyco-Token');
    const oferta = await request.json();
    const enviadas = JSON.parse(sessionStorage.getItem('simulado.beyco') ?? '[]');
    sessionStorage.setItem('simulado.beyco', JSON.stringify([...enviadas, oferta]));
    return ok({ id: 'oferta-simulada-' + (enviadas.length + 1) });
  }),

  // ---------- Stock: pagos ----------
  http.get('/api/chain/payment/list/company/:id', ({ request }) => {
    if (!conSesion()) return sinSesion();
    const u = new URL(request.url);
    const q = (u.searchParams.get('query') ?? '').toLowerCase();
    const preferida = u.searchParams.get('preferredWayOfPayment'), forma = u.searchParams.get('paymentType');
    const estado = u.searchParams.get('paymentStatus');
    const productor = Number(u.searchParams.get('farmerId')) || null;
    const signo = u.searchParams.get('sort') === 'ASC' ? 1 : -1;
    const items = leerPagos()
      .filter((p) => !q || `${p.recipientUserCustomer?.name ?? ''} ${p.recipientUserCustomer?.surname ?? ''}`.toLowerCase().includes(q))
      .filter((p) => (!preferida || p.preferredWayOfPayment === preferida) && (!forma || p.paymentType === forma))
      .filter((p) => !estado || p.paymentStatus === estado)
      .filter((p) => !productor || p.recipientUserCustomer?.id === productor)
      .sort((a, b) => ((a.id ?? 0) - (b.id ?? 0)) * signo);
    const desde = Number(u.searchParams.get('offset') ?? 0), cuantos = Number(u.searchParams.get('limit') ?? 20);
    return ok({ items: items.slice(desde, desde + cuantos), count: items.length, offset: desde, limit: cuantos });
  }),
  http.get('/api/chain/payment/list/purchase/:id', ({ params }) => (conSesion() ? paginado(leerPagos().filter((p) => p.stockOrder?.id === Number(params.id))) : sinSesion())),
  http.get('/api/chain/payment/list/bulk-payment/company/:id', () => (conSesion() ? paginado([...leerMasivos()].reverse()) : sinSesion())),
  http.get('/api/chain/payment/bulk-payment/:id', ({ params }) => {
    const m = leerMasivos().find((x) => x.id === Number(params.id));
    return m ? ok({ ...m, payments: leerPagos().filter((p) => (m.payments ?? []).some((x) => x.id === p.id)) }) : error(404, 'NOT_FOUND', 'Not found');
  }),
  // ---------- Tablero (fase 4b) ----------
  // Datos inventados y deterministas: por mes (o el período pedido) a partir del rango.
  http.get('/api/dashboard/deliveries-aggregated-data', ({ request }) => {
    if (!conSesion()) return sinSesion();
    const u = new URL(request.url);
    const tipo = (u.searchParams.get('aggregationType') ?? 'MONTH') as 'DAY' | 'WEEK' | 'MONTH' | 'YEAR';
    const factor = u.searchParams.get('organicOnly') === 'true' ? 0.4 : 1;
    const totals = periodosSimulados(tipo).map(([unit, year], i) => ({ unit, year, totalQuantity: Math.round((800 + ((i * 37) % 9) * 140) * factor) }));
    return ok({ unitType: tipo, totals });
  }),
  http.post('/api/dashboard/processing-performance-data', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const r = (await request.json()) as { aggregationType?: 'DAY' | 'WEEK' | 'MONTH' | 'YEAR' };
    const tipo = r.aggregationType ?? 'MONTH';
    const totals = periodosSimulados(tipo).map(([unit, year], i) => {
      const entrada = 500 + ((i * 53) % 7) * 90;
      const salida = Math.round(entrada * (0.18 + (i % 4) * 0.01));
      return { unit, year, inputQuantity: entrada, outputQuantity: salida, ratio: Math.round((salida / entrada) * 1000) / 10 };
    });
    return ok({ unitType: tipo, measureUnitType: { id: 1, code: 'KGM', label: 'kg' }, totals });
  }),
  http.get('/api/dashboard/deliveries-aggregated-data/export', () => new HttpResponse(new Blob(['simulado']), { headers: { 'Content-Type': 'application/octet-stream' } })),
  http.post('/api/dashboard/processing-performance-data/export', () => new HttpResponse(new Blob(['simulado']), { headers: { 'Content-Type': 'application/octet-stream' } })),
  http.get('/api/chain/payment/export/company/:id', () => new HttpResponse(new Blob(['simulado']), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' } })),
  http.get('/api/chain/payment/export/bulk-payment/company/:id', () => new HttpResponse(new Blob(['simulado']), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' } })),
  http.get('/api/chain/payment/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const p = leerPagos().find((x) => x.id === Number(params.id));
    return p ? ok(p) : error(404, 'NOT_FOUND', 'Not found');
  }),
  http.put('/api/chain/payment', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const p = (await request.json()) as ApiPayment;
    if (p.id) {
      // Un pago existente solo pasa a confirmado (como el backend).
      guardarPagos(leerPagos().map((x) => (x.id === p.id && p.paymentStatus === 'CONFIRMED' ? { ...x, paymentStatus: 'CONFIRMED', paymentConfirmedAtTime: new Date().toISOString(), paymentConfirmedByUser: { name: usuario.name, surname: usuario.surname } } : x)));
      return ok({ id: p.id });
    }
    const r = crearPago(p);
    return typeof r === 'string' ? error(400, 'VALIDATION_ERROR', r) : ok({ id: r.id });
  }),
  http.delete('/api/chain/payment/:id', ({ params }) => {
    if (!conSesion()) return sinSesion();
    const p = leerPagos().find((x) => x.id === Number(params.id));
    if (!p) return error(404, 'NOT_FOUND', 'Not found');
    guardarPagos(leerPagos().filter((x) => x.id !== p.id));
    recalcularSaldo(p.stockOrder!.id!);
    return ok();
  }),
  http.post('/api/chain/payment/bulk-payment', async ({ request }) => {
    if (!conSesion()) return sinSesion();
    const m = (await request.json()) as ApiBulkPayment;
    if (!m.paymentDescription) return error(400, 'INVALID_REQUEST', 'Payment description needs to be provided.');
    if (!m.receiptNumber) return error(400, 'INVALID_REQUEST', 'Recipient number is required.');
    if (!m.additionalProofs) return error(500, 'ERROR', 'NullPointerException');
    const creados = (m.payments ?? []).map((p) => crearPago(p, true));
    const mal = creados.find((x) => typeof x === 'string');
    if (mal) return error(400, 'VALIDATION_ERROR', mal as string);
    const guardado = { ...m, id: siguienteId++, createdBy: { name: usuario.name, surname: usuario.surname }, payments: creados as ApiPayment[] };
    guardarMasivos([...leerMasivos(), guardado]);
    return ok({ id: guardado.id });
  }),

  http.put('/api/user/profile', async ({ request }) => {
    if (!conSesion()) return error(401, 'UNAUTHORIZED', 'Unauthorized');
    usuario = { ...usuario, ...((await request.json()) as Partial<ApiUserGet>) };
    return ok(usuario);
  }),
];
