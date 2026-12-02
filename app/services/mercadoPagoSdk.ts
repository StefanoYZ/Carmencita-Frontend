export interface TokenizedCard {
  token: string;
  payment_method_id: string;
  payer: { email: string };
}
export interface MercadoPagoClient {
  bricks(): {
    create(kind: 'cardPayment', container: string, options: {
      initialization: { amount: number };
      callbacks: { onReady: () => void; onSubmit: (data: TokenizedCard) => Promise<void>; onError: () => void };
    }): Promise<{ unmount(): void }>;
  };
  yape(input: { phoneNumber: string; otp: string }): { create(): Promise<{ id: string }> };
}
type MercadoPagoConstructor = new (publicKey: string, options?: { locale: string }) => MercadoPagoClient;
declare global { interface Window { MercadoPago?: MercadoPagoConstructor } }

let loading: Promise<MercadoPagoConstructor> | null = null;
export function loadMercadoPago(): Promise<MercadoPagoConstructor> {
  if (window.MercadoPago) return Promise.resolve(window.MercadoPago);
  if (!loading) {
    loading = new Promise<MercadoPagoConstructor>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://sdk.mercadopago.com/js/v2';
      script.async = true;
      script.onload = () => window.MercadoPago ? resolve(window.MercadoPago) : reject(new Error('Checkout no disponible.'));
      script.onerror = () => { script.remove(); reject(new Error('Checkout no disponible.')); };
      document.head.appendChild(script);
    }).catch((reason) => { loading = null; throw reason; });
  }
  return loading;
}
