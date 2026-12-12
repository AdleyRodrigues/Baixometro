import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  GitMerge,
  Package,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Product } from '@baixometro/shared-types';
import { api } from '../api';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Skeleton } from '../components/ui/skeleton';
import { DeleteProductModal } from '../features/products/components/DeleteProductModal';
import { EditProductModal } from '../features/products/components/EditProductModal';
import { MergeProductModal } from '../features/products/components/MergeProductModal';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../lib/errorMessages';

export default function SettingsProductsPage() {
  const { isAuthenticated, openAuthModal } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Modal de Edição (Nome, Marca, GTIN)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState('');
  const [editBrand, setEditBrand] = useState('');
  const [editGtin, setEditGtin] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Modal de Mesclagem (Source -> Target)
  const [mergingSource, setMergingSource] = useState<Product | null>(null);
  const [targetProductId, setTargetProductId] = useState('');
  const [merging, setMerging] = useState(false);
  const [mergeError, setMergeError] = useState<string | null>(null);

  // Modal de Exclusão (apenas quando observation_count === 0)
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadProducts = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getProducts();
      setProducts(data);
    } catch (err) {
      const errInfo = getErrorMessage(err);
      setError(`${errInfo.message} ${errInfo.action || ''}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      // Visitante não tem produtos próprios: nem chama a API para não exibir aviso técnico.
      setProducts([]);
      setError(null);
      setLoading(false);
      return;
    }
    loadProducts().catch(() => {});
  }, [isAuthenticated]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.brand && p.brand.toLowerCase().includes(q)) ||
        (p.gtin && p.gtin.toLowerCase().includes(q)),
    );
  }, [products, searchQuery]);

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setEditName(product.name);
    setEditBrand(product.brand ?? '');
    setEditGtin(product.gtin ?? '');
    setEditError(null);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    if (!editName.trim()) {
      setEditError('O nome do produto é obrigatório');
      return;
    }

    setSavingEdit(true);
    setEditError(null);
    try {
      await api.updateProduct(editingProduct.id, {
        name: editName.trim(),
        brand: editBrand.trim() || undefined,
        gtin: editGtin.trim() || undefined,
      });
      setFeedback(`Produto "${editName.trim()}" atualizado com sucesso!`);
      setEditingProduct(null);
      await loadProducts();
    } catch (err) {
      const errInfo = getErrorMessage(err);
      setEditError(`${errInfo.message} ${errInfo.action || ''}`);
    } finally {
      setSavingEdit(false);
    }
  };

  const openMergeModal = (product: Product) => {
    setMergingSource(product);
    const otherProducts = products.filter((p) => p.id !== product.id);
    setTargetProductId(otherProducts[0]?.id ?? '');
    setMergeError(null);
  };

  const handleConfirmMerge = async (e: FormEvent) => {
    e.preventDefault();
    if (!mergingSource) return;
    if (!targetProductId) {
      setMergeError('Selecione o produto de destino');
      return;
    }

    setMerging(true);
    setMergeError(null);
    try {
      const result = await api.mergeProducts({
        source_product_id: mergingSource.id,
        target_product_id: targetProductId,
      });
      setFeedback(
        `Produtos mesclados! O produto principal agora é "${result.name}" com ${result.observation_count} compras associadas.`,
      );
      setMergingSource(null);
      await loadProducts();
    } catch (err) {
      const errInfo = getErrorMessage(err);
      setMergeError(`${errInfo.message} ${errInfo.action || ''}`);
    } finally {
      setMerging(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteProduct(deletingProduct.id);
      setFeedback(`Produto "${deletingProduct.name}" excluído.`);
      setDeletingProduct(null);
      await loadProducts();
    } catch (err) {
      const errInfo = getErrorMessage(err);
      setDeleteError(`${errInfo.message} ${errInfo.action || ''}`);
    } finally {
      setDeleting(false);
    }
  };

  const selectedTargetProduct = products.find((p) => p.id === targetProductId);

  if (!isAuthenticated) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="flex flex-col gap-4"
      >
        <div className="space-y-1">
          <Link
            to="/settings"
            className="inline-flex min-h-[44px] items-center gap-1.5 py-2 text-sm font-medium text-primary transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Voltar para Ajustes</span>
          </Link>
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-bold tracking-tight text-foreground">Produtos Padronizados</h1>
          </div>
        </div>

        <Card className="p-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
            <Package className="h-6 w-6" />
          </div>
          <h2 className="text-sm font-semibold text-foreground">Entre para ver seus produtos</h2>
          <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
            Seus produtos padronizados ficam na sua conta. Assim você edita nomes e junta itens
            repetidos sem mexer no que é de outra pessoa.
          </p>
          <Button
            type="button"
            className="mt-4 min-h-[44px] w-full sm:w-auto"
            onClick={() => openAuthModal({ defaultTab: 'register' })}
          >
            Entrar ou criar conta
          </Button>
        </Card>
      </motion.div>
    );
  }

  return (
    <>
      <EditProductModal
        product={editingProduct}
        onClose={() => setEditingProduct(null)}
        name={editName}
        setName={setEditName}
        brand={editBrand}
        setBrand={setEditBrand}
        gtin={editGtin}
        setGtin={setEditGtin}
        saving={savingEdit}
        error={editError}
        onSubmit={handleSaveEdit}
      />

      <MergeProductModal
        mergingSource={mergingSource}
        onClose={() => setMergingSource(null)}
        targetProductId={targetProductId}
        setTargetProductId={setTargetProductId}
        products={products}
        selectedTargetProduct={selectedTargetProduct}
        merging={merging}
        error={mergeError}
        onSubmit={handleConfirmMerge}
      />

      <DeleteProductModal
        product={deletingProduct}
        onClose={() => {
          setDeletingProduct(null);
          setDeleteError(null);
        }}
        deleting={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
      />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="flex flex-col gap-4"
      >
        {/* Header */}
        <div className="space-y-1">
          <Link
            to="/settings"
            className="inline-flex min-h-[44px] items-center gap-1.5 py-2 text-sm font-medium text-primary transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Voltar para Ajustes</span>
          </Link>
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-bold tracking-tight text-foreground">Produtos Padronizados</h1>
            {!loading && (
              <Badge variant="secondary">
                {products.length} {products.length === 1 ? 'produto' : 'produtos'}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Consulte produtos cadastrados, edite nomes e marcas ou junte itens repetidos
          </p>
        </div>

        {feedback && (
          <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/10 p-3.5 text-xs text-primary">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
              <span>{feedback}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Fechar aviso"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-destructive">
            {error}
          </div>
        )}

        {/* Barra de Busca */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Buscar por nome, marca ou código de barras"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Lista de Produtos */}
        {loading ? (
          <div className="flex flex-col gap-2.5">
            {[1, 2, 3, 4, 5].map((idx) => (
              <Skeleton key={idx} className="h-[72px] w-full" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <Card className="py-12 text-center text-xs text-muted-foreground">
            {searchQuery
              ? `Nenhum produto encontrado para "${searchQuery}".`
              : 'Nenhum produto cadastrado ainda. Eles são criados automaticamente ao salvar notas.'}
          </Card>
        ) : (
          <div className="flex flex-col gap-2.5">
            {filteredProducts.map((p) => (
              <Card key={p.id} className="border-border hover:border-border transition-colors">
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-primary">
                      <Package className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
                        <span className="line-clamp-2 break-words text-sm font-semibold leading-snug text-foreground">
                          {p.name}
                        </span>
                        {p.brand && (
                          <Badge
                            variant="secondary"
                            className="whitespace-nowrap shrink-0 text-xs font-medium"
                          >
                            {p.brand}
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                        {p.gtin ? (
                          <span className="font-mono">Código de barras: {p.gtin}</span>
                        ) : (
                          <span className="italic text-muted-foreground">Sem código de barras</span>
                        )}
                        <span className="hidden sm:inline" aria-hidden="true">
                          •
                        </span>
                        <span>
                          {p.observation_count}{' '}
                          {p.observation_count === 1 ? 'compra registrada' : 'compras registradas'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      to={`/products/${p.id}`}
                      className="inline-flex h-11 min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-secondary px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-foreground"
                    >
                      <span>Histórico</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-primary" />
                    </Link>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => openEditModal(p)}
                      className="h-11 min-h-[44px] px-3 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Editar</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => openMergeModal(p)}
                      title="Mesclar com outro produto duplicado"
                      className="h-11 min-h-[44px] px-3 text-xs"
                    >
                      <GitMerge className="h-3.5 w-3.5 text-primary" />
                      <span>Mesclar</span>
                    </Button>
                    {p.observation_count === 0 && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        onClick={() => setDeletingProduct(p)}
                        aria-label={`Excluir ${p.name}`}
                        className="h-11 w-11 min-h-[44px] min-w-[44px]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </motion.div>
    </>
  );
}
