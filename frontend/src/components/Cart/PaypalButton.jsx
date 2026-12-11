import { PayPalButtons, PayPalScriptProvider } from "@paypal/react-paypal-js";

export default function PaypalButton({ amount, onSuccess, onError }) {
  const clientId = import.meta.env.VITE_PAYPAL_CLIENT_ID;

  if (!clientId) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-xs text-amber-800">
        PayPal sandbox is not configured (`VITE_PAYPAL_CLIENT_ID` unset). Use{" "}
        <span className="font-semibold">Credit / Debit Card</span> or{" "}
        <span className="font-semibold">Cash on Delivery</span> below for local
        testing.
      </div>
    );
  }

  return (
    <div>
      <PayPalScriptProvider options={{ "client-id": clientId }}>
        <PayPalButtons
          style={{ layout: "vertical" }}
          createOrder={(data, actions) => {
            return actions.order.create({
              purchase_units: [
                { amount: { value: Number(amount).toFixed(2) } },
              ],
            });
          }}
          onApprove={(data, actions) => {
            return actions.order.capture().then(onSuccess);
          }}
          onError={onError}
        />
      </PayPalScriptProvider>
    </div>
  );
}
