import { QueryClient } from "@tanstack/react-query";

// One QueryClient for the whole app; mounted once in main.tsx.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 },
  },
});
