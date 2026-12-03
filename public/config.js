// Configuración de la instalación, leída en tiempo de ejecución (no en el build).
// En el contenedor este archivo se reemplaza al arrancar con los valores de las variables de
// entorno (ver deploy/nginx/40-config-v2.sh). Estos son los valores de desarrollo.
window.__INATRACE__ = {
  // Debe coincidir con INATrace.requestLog.token del backend (el de desarrollo es "token").
  tokenRegistro: 'token',
  // Raíz pública de los QR (APP_BASE_URL de la versión actual); vacío = el origen de la página.
  urlPublica: '',
  // Ruta de los QR impresos (QR_CODE_BASE_PATH de la versión actual).
  rutaQr: 'q-cd',
  // Beyco (BEYCO_AUTH_URL y BEYCO_CLIENT_ID de la versión actual). Vacíos: sin Beyco.
  beycoUrl: '',
  beycoClientId: '',
  // Logo de la institución (/v2/marca/… o https). Vacío: el de INATrace.
  marcaNombre: '',
  marcaLogo: '',
  marcaLogoOscuro: '',
};
