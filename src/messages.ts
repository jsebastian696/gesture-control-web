import type { GestureControlErrorCode } from './cursor';
import type { GestureName } from './engine';

export interface CursorMessages {
  start: string;
  stop: string;
  loading: string;
  help: string;
  errors: Record<GestureControlErrorCode, string>;
  gestures: Record<GestureName, string>;
  zoom: string;
  confirm: {
    title: string;
    hint: string;
    accept: string;
    reject: string;
    accepted: string;
    rejected: string;
    closing: string; // "{n}" = seconds left
  };
}

/** Emoji shown for each gesture. */
export const GESTURE_EMOJI: Record<GestureName, string> = {
  'thumbs-up': '👍',
  'thumbs-down': '👎',
  peace: '✌️',
  rock: '🤘',
  call: '🤙',
  'swipe-left': '👈',
  'swipe-right': '👉',
};

export const MESSAGES: Record<'es' | 'en' | 'pt', CursorMessages> = {
  es: {
    start: 'Activar control por gestos',
    stop: 'Desactivar control por gestos',
    loading: 'Cargando…',
    help: 'Mueve la mano para mover el cursor · junta pulgar e índice para hacer clic · cierra el puño y muévelo para desplazarte · también detecta 👍 👎 ✌️ 🤘 🤙 y deslizar la mano',
    errors: {
      unsupported: 'Tu navegador no permite usar la cámara.',
      'insecure-context': 'La cámara solo funciona en https.',
      'not-allowed': 'Bloqueaste la cámara. Para permitirla, haz clic en el ícono que está a la izquierda de la dirección → Cámara → Permitir, y vuelve a intentarlo.',
      blocked: 'La cámara está bloqueada para este sitio, por eso el navegador no la pide. Haz clic en el ícono que está a la izquierda de la dirección → Cámara → Permitir, y vuelve a intentarlo.',
      'blocked-by-system': 'Tu sistema bloquea la cámara para el navegador. En Windows: Configuración → Privacidad y seguridad → Cámara → activa el acceso para el navegador. En Mac: Ajustes del Sistema → Privacidad y seguridad → Cámara.',
      'not-found': 'No encontramos una cámara en este dispositivo.',
      'in-use': 'Otra aplicación está usando la cámara.',
      'model-load-failed': 'No se pudo cargar el reconocimiento de manos. Revisa tu conexión.',
      unknown: 'Ocurrió un error con la cámara.',
    },
    gestures: {
      'thumbs-up': 'Pulgar arriba',
      'thumbs-down': 'Pulgar abajo',
      peace: 'Amor y paz',
      rock: 'Rock',
      call: 'Llámame',
      'swipe-left': 'Deslizar a la izquierda',
      'swipe-right': 'Deslizar a la derecha',
    },
    zoom: 'Zoom',
    confirm: {
      title: '¿Confirmas?',
      hint: 'Haz 👍 para aceptar o 👎 para rechazar',
      accept: 'Aceptar',
      reject: 'Rechazar',
      accepted: '¡Captado! Aceptado',
      rejected: 'Rechazado',
      closing: 'Se cierra en {n}…',
    },
  },
  en: {
    start: 'Turn on gesture control',
    stop: 'Turn off gesture control',
    loading: 'Loading…',
    help: 'Move your hand to move the cursor · pinch thumb and index to click · close your fist and move it to scroll · 👍 👎 ✌️ 🤘 🤙 and hand swipes are detected too',
    errors: {
      unsupported: 'Your browser cannot use the camera.',
      'insecure-context': 'The camera only works over https.',
      'not-allowed': 'You blocked the camera. To allow it, click the icon left of the address → Camera → Allow, then try again.',
      blocked: 'The camera is blocked for this site, so the browser no longer asks. Click the icon left of the address → Camera → Allow, then try again.',
      'blocked-by-system': 'Your system blocks the camera for the browser. On Windows: Settings → Privacy & security → Camera → allow the browser. On Mac: System Settings → Privacy & Security → Camera.',
      'not-found': 'No camera found on this device.',
      'in-use': 'Another app is using the camera.',
      'model-load-failed': 'Hand tracking could not load. Check your connection.',
      unknown: 'Something went wrong with the camera.',
    },
    gestures: {
      'thumbs-up': 'Thumbs up',
      'thumbs-down': 'Thumbs down',
      peace: 'Peace',
      rock: 'Rock on',
      call: 'Call me',
      'swipe-left': 'Swipe left',
      'swipe-right': 'Swipe right',
    },
    zoom: 'Zoom',
    confirm: {
      title: 'Do you confirm?',
      hint: 'Show 👍 to accept or 👎 to reject',
      accept: 'Accept',
      reject: 'Reject',
      accepted: 'Got it! Accepted',
      rejected: 'Rejected',
      closing: 'Closing in {n}…',
    },
  },
  pt: {
    start: 'Ativar controle por gestos',
    stop: 'Desativar controle por gestos',
    loading: 'Carregando…',
    help: 'Mova a mão para mover o cursor · junte polegar e indicador para clicar · feche o punho e mova-o para rolar · também detecta 👍 👎 ✌️ 🤘 🤙 e deslizar a mão',
    errors: {
      unsupported: 'Seu navegador não permite usar a câmera.',
      'insecure-context': 'A câmera só funciona em https.',
      'not-allowed': 'Você bloqueou a câmera. Para permitir, clique no ícone à esquerda do endereço → Câmera → Permitir, e tente de novo.',
      blocked: 'A câmera está bloqueada para este site, por isso o navegador não pergunta mais. Clique no ícone à esquerda do endereço → Câmera → Permitir, e tente de novo.',
      'blocked-by-system': 'Seu sistema bloqueia a câmera para o navegador. No Windows: Configurações → Privacidade e segurança → Câmera → permita o navegador. No Mac: Ajustes do Sistema → Privacidade e Segurança → Câmera.',
      'not-found': 'Nenhuma câmera encontrada neste dispositivo.',
      'in-use': 'Outro aplicativo está usando a câmera.',
      'model-load-failed': 'Não foi possível carregar o rastreamento de mãos. Verifique sua conexão.',
      unknown: 'Ocorreu um erro com a câmera.',
    },
    gestures: {
      'thumbs-up': 'Joinha',
      'thumbs-down': 'Polegar para baixo',
      peace: 'Paz e amor',
      rock: 'Rock',
      call: 'Me liga',
      'swipe-left': 'Deslizar para a esquerda',
      'swipe-right': 'Deslizar para a direita',
    },
    zoom: 'Zoom',
    confirm: {
      title: 'Você confirma?',
      hint: 'Faça 👍 para aceitar ou 👎 para recusar',
      accept: 'Aceitar',
      reject: 'Recusar',
      accepted: 'Entendido! Aceito',
      rejected: 'Recusado',
      closing: 'Fechando em {n}…',
    },
  },
};

export function messagesFor(lang: string | undefined): CursorMessages {
  const base = (lang ?? '').slice(0, 2).toLowerCase();
  return base === 'es' || base === 'pt' ? MESSAGES[base] : MESSAGES.en;
}
