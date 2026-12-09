import type { GestureControlErrorCode } from './cursor';

export interface CursorMessages {
  start: string;
  stop: string;
  loading: string;
  help: string;
  errors: Record<GestureControlErrorCode, string>;
}

export const MESSAGES: Record<'es' | 'en' | 'pt', CursorMessages> = {
  es: {
    start: 'Activar control por gestos',
    stop: 'Desactivar control por gestos',
    loading: 'Cargando…',
    help: 'Mueve la mano para mover el cursor · junta pulgar e índice para hacer clic · cierra el puño y muévelo para desplazarte · ✌️ sostenido para pausar',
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
  },
  en: {
    start: 'Turn on gesture control',
    stop: 'Turn off gesture control',
    loading: 'Loading…',
    help: 'Move your hand to move the cursor · pinch thumb and index to click · close your fist and move it to scroll · hold ✌️ to pause',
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
  },
  pt: {
    start: 'Ativar controle por gestos',
    stop: 'Desativar controle por gestos',
    loading: 'Carregando…',
    help: 'Mova a mão para mover o cursor · junte polegar e indicador para clicar · feche o punho e mova-o para rolar · segure ✌️ para pausar',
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
  },
};

export function messagesFor(lang: string | undefined): CursorMessages {
  const base = (lang ?? '').slice(0, 2).toLowerCase();
  return base === 'es' || base === 'pt' ? MESSAGES[base] : MESSAGES.en;
}
