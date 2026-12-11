import { QueryClientProvider } from "@tanstack/react-query";
import type { Preview } from "@storybook/react-vite";
import { MemoryRouter } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "../src/context/AuthContext.tsx";
import { CartProvider } from "../src/context/CartContext";
import { MarketplaceProvider } from "../src/context/MarketplaceContext.tsx";
import { OrderProvider } from "../src/context/OrderContext.tsx";
import { ProductProvider } from "../src/context/ProductContext.tsx";
import { WishlistProvider } from "../src/context/WishlistContext";
import "../src/index.css";
import { createAppQueryClient } from "../src/lib/queryClient.ts";

const preview: Preview = {
  parameters: {
    a11y: {
      test: "error",
    },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    layout: "centered",
  },
  decorators: [
    (Story) => {
      const client = createAppQueryClient();
      return (
        <QueryClientProvider client={client}>
          <AuthProvider>
            <ProductProvider>
              <MarketplaceProvider>
                <OrderProvider>
                  <WishlistProvider>
                    <CartProvider>
                      <MemoryRouter>
                        <Toaster position="top-right" richColors />
                        <Story />
                      </MemoryRouter>
                    </CartProvider>
                  </WishlistProvider>
                </OrderProvider>
              </MarketplaceProvider>
            </ProductProvider>
          </AuthProvider>
        </QueryClientProvider>
      );
    },
  ],
};

export default preview;
