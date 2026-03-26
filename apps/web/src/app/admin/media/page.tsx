"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { prepareImages } from "@/lib/image-processing";
import {
  deleteAdminMediaAsset,
  getAdminMediaAssets,
  getAdminProducts,
  getAdminStores,
  updateAdminProduct,
  updateAdminStore,
  uploadAdminAsset,
} from "@/lib/queries";

export default function AdminMediaPage() {
  const { accessToken, user } = useAuth();
  const queryClient = useQueryClient();
  const [storeId, setStoreId] = useState("");
  const [productId, setProductId] = useState("");

  const storesQuery = useQuery({ queryKey: ["admin-stores", accessToken], queryFn: () => getAdminStores(accessToken), enabled: Boolean(accessToken) });
  const productsQuery = useQuery({ queryKey: ["admin-products", accessToken], queryFn: () => getAdminProducts(accessToken), enabled: Boolean(accessToken) });
  const storeAssetsQuery = useQuery({
    queryKey: ["admin-media-assets", "store", storeId, accessToken],
    queryFn: () => getAdminMediaAssets(accessToken, "store", storeId),
    enabled: Boolean(accessToken && storeId),
  });
  const productAssetsQuery = useQuery({
    queryKey: ["admin-media-assets", "product", productId, accessToken],
    queryFn: () => getAdminMediaAssets(accessToken, "product", productId),
    enabled: Boolean(accessToken && productId),
  });

  const uploadMutation = useMutation({
    mutationFn: async ({
      entityType,
      entityId,
      files,
    }: {
      entityType: "stores" | "products";
      entityId: string;
      files: FileList;
    }) => {
      const prepared = await prepareImages(files, entityType === "stores" ? "landscape" : "square");
      return Promise.all(prepared.map((file) => uploadAdminAsset(accessToken, { entityType, entityId, file })));
    },
    onSuccess: async (_data, variables) => {
      if (variables.entityType === "stores") {
        await queryClient.invalidateQueries({ queryKey: ["admin-media-assets", "store", variables.entityId] });
      } else {
        await queryClient.invalidateQueries({ queryKey: ["admin-media-assets", "product", variables.entityId] });
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (mediaAssetId: string) => deleteAdminMediaAsset(accessToken, mediaAssetId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-media-assets"] });
    },
  });

  const setPrimaryStoreMutation = useMutation({
    mutationFn: (url: string) => updateAdminStore(accessToken, storeId, { logoUrl: url }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-stores"] });
    },
  });

  const setPrimaryProductMutation = useMutation({
    mutationFn: (url: string) => updateAdminProduct(accessToken, productId, { imageUrl: url }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-products"] });
    },
  });

  const selectedStore = useMemo(() => storesQuery.data?.stores.find((store) => store.id === storeId) ?? null, [storesQuery.data, storeId]);
  const selectedProduct = useMemo(() => productsQuery.data?.products.find((product) => product.id === productId) ?? null, [productsQuery.data, productId]);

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
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6">
      <section className="rounded-[32px] border bg-card p-6 shadow-soft">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold">Mídia do Catálogo</h1>
            <p className="mt-2 text-sm text-foreground/70">Upload múltiplo com crop central e compressão WebP antes do envio ao Supabase Storage.</p>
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
          <h2 className="text-xl font-bold">Galeria da Loja</h2>
          <div className="mt-4 grid gap-3">
            <select className="rounded-2xl border bg-background px-4 py-3 outline-none" value={storeId} onChange={(event) => setStoreId(event.target.value)}>
              <option value="">Selecione a loja</option>
              {storesQuery.data?.stores.map((store) => (
                <option key={store.id} value={store.id}>{store.name}</option>
              ))}
            </select>
            <label className="grid gap-2 text-sm font-semibold">
              Enviar múltiplas imagens da loja
              <input type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={(event) => {
                if (event.target.files?.length && storeId) {
                  uploadMutation.mutate({ entityType: "stores", entityId: storeId, files: event.target.files });
                }
              }} />
            </label>
            {selectedStore?.logo_url ? <img src={selectedStore.logo_url} alt="Imagem principal da loja" className="h-40 w-full rounded-2xl object-cover" /> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              {storeAssetsQuery.data?.assets.map((asset) => (
                <div key={asset.id} className="rounded-2xl bg-muted p-3">
                  <img src={asset.public_url} alt="Asset da loja" className="h-32 w-full rounded-xl object-cover" />
                  <div className="mt-3 flex gap-2">
                    <Button variant="outline" onClick={() => setPrimaryStoreMutation.mutate(asset.public_url)}>Definir principal</Button>
                    <Button variant="ghost" onClick={() => deleteMutation.mutate(asset.id)}>Excluir</Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </article>

        <article className="rounded-[28px] border bg-card p-6 shadow-soft">
          <h2 className="text-xl font-bold">Galeria do Produto</h2>
          <div className="mt-4 grid gap-3">
            <select className="rounded-2xl border bg-background px-4 py-3 outline-none" value={productId} onChange={(event) => setProductId(event.target.value)}>
              <option value="">Selecione o produto</option>
              {productsQuery.data?.products.map((product) => (
                <option key={product.id} value={product.id}>{product.name}</option>
              ))}
            </select>
            <label className="grid gap-2 text-sm font-semibold">
              Enviar múltiplas imagens do produto
              <input type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={(event) => {
                if (event.target.files?.length && productId) {
                  uploadMutation.mutate({ entityType: "products", entityId: productId, files: event.target.files });
                }
              }} />
            </label>
            {selectedProduct?.image_url ? <img src={selectedProduct.image_url} alt="Imagem principal do produto" className="h-40 w-full rounded-2xl object-cover" /> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              {productAssetsQuery.data?.assets.map((asset) => (
                <div key={asset.id} className="rounded-2xl bg-muted p-3">
                  <img src={asset.public_url} alt="Asset do produto" className="h-32 w-full rounded-xl object-cover" />
                  <div className="mt-3 flex gap-2">
                    <Button variant="outline" onClick={() => setPrimaryProductMutation.mutate(asset.public_url)}>Definir principal</Button>
                    <Button variant="ghost" onClick={() => deleteMutation.mutate(asset.id)}>Excluir</Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </article>
      </section>
    </main>
  );
}
