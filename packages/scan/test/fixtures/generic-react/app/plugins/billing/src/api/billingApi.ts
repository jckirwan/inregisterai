import { baseApi } from '@acme/platform';

export const billingApi = baseApi.injectEndpoints({
  endpoints: builder => ({
    getInvoices: builder.query<Invoice[], void>({
      query: () => '/invoices',
    }),
    payInvoice: builder.mutation<void, string>({
      query: id => ({ url: `/invoices/${id}/pay`, method: 'POST' }),
    }),
  }),
});

export async function prefetch() {
  await fetch('/invoices');
}
