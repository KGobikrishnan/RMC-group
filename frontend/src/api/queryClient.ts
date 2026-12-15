import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: false },
  },
});

export function cachedRequest<T>(key: readonly string[], request: () => Promise<T>): Promise<T> {
  return queryClient.fetchQuery({ queryKey: key, queryFn: request });
}

export function invalidateResource(resource: string): void {
  void queryClient.invalidateQueries({ queryKey: [resource], refetchType: 'none' });
}
