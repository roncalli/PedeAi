"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { getAdminProducts, getAdminStores, updateAdminProduct, updateAdminStore, uploadAdminAsset } from "@/lib/queries";

export default function AdminMediaPage() {
  const { accessToken, user } = useAuth();
  const queryClient = useQueryClient();
  const [storeId, setStoreId] = useState("");
  const [productId, setProductId] = useState("");

  const storesQuery = useQuery({
    queryKey: ["admin-stores", accessToken],
    queryFn: () => getAdminStores(accessToken),
    enabled: Boolean(accessToken),
  });

  const productsQuery = useQuery({
    queryKey: ["admin-products", accessToken],
    queryFn: () => getAdminProducts(accessToken),
    enabled: Boolean(accessToken),
  });

  const storeImageMutation = useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const upload = await uploadAdminAsset(accessToken, { entityType: "stores", entityId: id, file });
      return updateAdminStore(accessToken, id, { logoUrl: upload.publicUrl });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-stores"] });
    },
  });

  const productImageMutation = useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const upload = await uploadAdminAsset(accessToken, { entityType: "products", entityId: id, file });
      return updateAdminProduct(accessToken, id, { imageUrl: upload.publicUrl });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-products"] });
    },
  });

  if (!user) {
    return (
      <main className="mx-auto min-h-screen max-w-4xl px-4 py-8 sm:px-6">
        <div className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h1 className="text-3xl font-extrabold">Mídia</h1>
          <p className="mt-3 text-sm text-foreground/70">Faça login para enviar imagens para lojas e produtos.</p>
          <Button asChild className="mt-6">
            <Link href="/login">Ir para login</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6">
      <section className="rounded-[32px] border bg-card p-6 shadow-soft">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold">Mídia do Catálogo</h1>
            <p className="mt-2 text-sm text-foreground/70">Uploads via Supabase Storage com bucket público `merchant-assets`.</p>
          </div>
          <div className="flex gap-3">
            <Button asChild variant="outline">
              <Link href="/admin">Voltar ao admin</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Voltar ao app</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-6 lg:grid-cols-2">
        <article className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Imagem da Loja</h2>
          <div className="mt-4 grid gap-3">
            <select className="rounded-2xl border bg-background px-4 py-3 outline-none" value={storeId} onChange={(event) => setStoreId(event.target.value)}>
              <option value="">Selecione a loja</option>
              {storesQuery.data?.stores.map((store) => (
                <option key={store.id} value={store.id}>{store.name}</option>
              ))}
            </select>
            <label className="grid gap-2 text-sm font-semibold">
              Arquivo da loja
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
                const file = event.target.files?.[0];
                if (file && storeId) storeImageMutation.mutate({ id: storeId, file });
              }} />
            </label>
            {storesQuery.data?.stores.find((store) => store.id === storeId)?.logo_url ? (
              <img
                src={storesQuery.data.stores.find((store) => store.id === storeId)?.logo_url ?? ""}
                alt="Preview da loja"
                className="h-40 w-full rounded-2xl object-cover"
              />
            ) : null}
          </div>
        </article>

        <article className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Imagem do Produto</h2>
          <div className="mt-4 grid gap-3">
            <select className="rounded-2xl border bg-background px-4 py-3 outline-none" value={productId} onChange={(event) => setProductId(event.target.value)}>
              <option value="">Selecione o produto</option>
              {productsQuery.data?.products.map((product) => (
                <option key={product.id} value={product.id}>{product.name}</option>
              ))}
            </select>
            <label className="grid gap-2 text-sm font-semibold">
              Arquivo do produto
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
                const file = event.target.files?.[0];
                if (file && productId) productImageMutation.mutate({ id: productId, file });
              }} />
            </label>
            {productsQuery.data?.products.find((product) => product.id === productId)?.image_url ? (
              <img
                src={productsQuery.data.products.find((product) => product.id === productId)?.image_url ?? ""}
                alt="Preview do produto"
                className="h-40 w-full rounded-2xl object-cover"
              />
            ) : null}
          </div>
        </article>
      </section>
    </main>
  );
}
