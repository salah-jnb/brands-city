import React, { useState, useEffect } from 'react';
import { Plus, Pencil, Trash2, Search, X, Palette, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import OriginalBadge from '@/components/OriginalBadge';
import SizeStockGrid, { emptySizes } from '@/components/admin/SizeStockGrid';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Shoe, ShoeSize, ShoeColor } from '@/types';
import { shoesApi, getImageUrl } from '@/services/api';
import { toast } from 'sonner';
import Loader from '@/components/Loader';
import { responsiveDialog, dialogHeaderClass, dialogBodyClass, dialogFooterClass } from '@/components/admin/dialogClasses';

// Aperçu d'un fichier choisi (libère l'URL temporaire au démontage)
const FilePreview: React.FC<{ file: File; className?: string }> = ({ file, className }) => {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url ? <img src={url} alt="" className={className} /> : null;
};

const AdminProducts: React.FC = () => {
  const [shoes, setShoes] = useState<Shoe[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingShoe, setEditingShoe] = useState<Shoe | null>(null);
  
  // Color management state
  const [isColorDialogOpen, setIsColorDialogOpen] = useState(false);
  const [colorShoe, setColorShoe] = useState<Shoe | null>(null);
  const [newColor, setNewColor] = useState({ colorName: '', colorCode: '#000000', imageUrl: '' });
  const [newColorFile, setNewColorFile] = useState<File | null>(null);
  
  // Form colors state (for new product)
  const [formColors, setFormColors] = useState<{ colorName: string; colorCode: string; imageUrl: string; file?: File; sizes: { size: number; quantity: number }[] }[]>([]);
  const [newFormColorSizes, setNewFormColorSizes] = useState(emptySizes());
  const [newColorSizes, setNewColorSizes] = useState(emptySizes());
  const [newFormColor, setNewFormColor] = useState({ colorName: '', colorCode: '#000000', imageUrl: '' });
  const [newFormColorFile, setNewFormColorFile] = useState<File | null>(null);
  const [isCustomBrand, setIsCustomBrand] = useState(false);
  const [customBrand, setCustomBrand] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  // Fetch shoes and brands from API
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      const [shoesResponse, brandsResponse] = await Promise.all([
        shoesApi.getAll(),
        shoesApi.getBrands()
      ]);
      if (shoesResponse.data) {
        setShoes(shoesResponse.data);
      }
      if (brandsResponse.data) {
        setBrands(brandsResponse.data);
      }
      setIsLoading(false);
    };
    fetchData();
  }, []);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    brand: '',
    price: '',
    isOriginal: false,
    imageUrl: '',
    sizes: [
      { id: 0, size: 39, quantity: 0 },
      { id: 0, size: 40, quantity: 0 },
      { id: 0, size: 41, quantity: 0 },
      { id: 0, size: 42, quantity: 0 },
      { id: 0, size: 43, quantity: 0 },
      { id: 0, size: 44, quantity: 0 },
      { id: 0, size: 45, quantity: 0 },
    ] as ShoeSize[],
  });

  const filteredShoes = shoes.filter(
    (shoe) =>
      shoe.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      shoe.brand.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const resetForm = () => {
    setFormData({
      name: '',
      brand: '',
      price: '',
      isOriginal: false,
      imageUrl: '',
      sizes: [] as { id: number; colorId?: number | null; size: number; quantity: number }[],
    });
    setFormColors([]);
    setNewFormColor({ colorName: '', colorCode: '#000000', imageUrl: '' });
    setNewFormColorFile(null);
    setIsCustomBrand(false);
    setCustomBrand('');
    setEditingShoe(null);
  };

  const addFormColor = () => {
    if (!newFormColor.colorName) {
      toast.error('Veuillez entrer un nom de couleur');
      return;
    }
    if (!newFormColorFile) {
      toast.error('Veuillez sélectionner une image');
      return;
    }
    setFormColors([...formColors, { ...newFormColor, file: newFormColorFile, sizes: newFormColorSizes }]);
    setNewFormColorSizes(emptySizes());
    setNewFormColor({ colorName: '', colorCode: '#000000', imageUrl: '' });
    setNewFormColorFile(null);
  };

  const removeFormColor = (index: number) => {
    setFormColors(formColors.filter((_, i) => i !== index));
  };

  const handleOpenCreate = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (shoe: Shoe) => {
    setEditingShoe(shoe);
    setFormData({
      name: shoe.name,
      brand: shoe.brand,
      price: shoe.price.toString(),
      isOriginal: !!shoe.isOriginal,
      imageUrl: shoe.imageUrl || '',
      sizes: shoe.sizes,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const finalBrand = isCustomBrand ? customBrand : formData.brand;
    
    const priceValue = parseFloat(formData.price);
    if (!formData.name || !finalBrand || !formData.price || Number.isNaN(priceValue) || priceValue < 0) {
      toast.error('Veuillez remplir tous les champs obligatoires');
      return;
    }

    if (!editingShoe && formColors.length === 0) {
      toast.error('Veuillez ajouter au moins une couleur');
      return;
    }

    if (editingShoe) {
      // Update existing shoe via API
      setIsUploading(true);
      const response = await shoesApi.update(editingShoe.id.toString(), {
        name: formData.name,
        brand: finalBrand,
        price: parseFloat(formData.price),
        isOriginal: formData.isOriginal,
        sizes: formData.sizes,
      });
      setIsUploading(false);

      if (response.data) {
        setShoes((prev) => prev.map((s) => (s.id === editingShoe.id ? response.data! : s)));
        if (isCustomBrand && customBrand && !brands.includes(customBrand)) {
          setBrands((prev) => [...prev, customBrand].sort());
        }
        toast.success('Produit mis à jour !');
      } else {
        toast.error(response.error || 'Erreur lors de la mise à jour');
        return;
      }
    } else {
      // Upload images and create new shoe
      setIsUploading(true);
      try {
        // Step 1: Upload all color images
        const uploadedColors: { colorName: string; colorCode: string; imageUrl: string; sizes: { size: number; quantity: number }[] }[] = [];
        
        for (const color of formColors) {
          if (color.file) {
            const uploadResult = await shoesApi.uploadImage(color.file, color.colorName);
            if (uploadResult.data) {
              uploadedColors.push({
                colorName: color.colorName,
                colorCode: color.colorCode,
                imageUrl: uploadResult.data.imageUrl,
                sizes: color.sizes.filter((x) => x.quantity > 0),
              });
            } else {
              toast.error(`Erreur lors de l'upload de l'image pour ${color.colorName}`);
              setIsUploading(false);
              return;
            }
          }
        }

        // Step 2: Create shoe via API
        const createResponse = await shoesApi.create({
          name: formData.name,
          brand: finalBrand,
          price: parseFloat(formData.price),
          isOriginal: formData.isOriginal,
        });

        if (!createResponse.data) {
          toast.error(createResponse.error || 'Erreur lors de la création du produit');
          setIsUploading(false);
          return;
        }

        const createdShoe = createResponse.data;

        // Step 3: Add colors to the created shoe
        for (const color of uploadedColors) {
          await shoesApi.addColor(createdShoe.id, {
            colorName: color.colorName,
            colorCode: color.colorCode,
            imageUrl: color.imageUrl,
            sizes: color.sizes,
          });
        }

        // Refresh the shoe list
        const refreshResponse = await shoesApi.getAll();
        if (refreshResponse.data) {
          setShoes(refreshResponse.data);
        }
        
        // Add new brand to list if custom
        if (isCustomBrand && customBrand && !brands.includes(customBrand)) {
          setBrands((prev) => [...prev, customBrand].sort());
        }
        
        toast.success('Produit créé !');
      } catch {
        toast.error('Erreur lors de la création du produit');
      } finally {
        setIsUploading(false);
      }
    }

    setIsDialogOpen(false);
    resetForm();
  };

  const handleDelete = async (id: number) => {
    if (confirm('Êtes-vous sûr de vouloir supprimer ce produit ?')) {
      const response = await shoesApi.delete(id.toString());
      if (!response.error) {
        setShoes((prev) => prev.filter((s) => s.id !== id));
        toast.success('Produit supprimé !');
      } else {
        toast.error(response.error || 'Erreur lors de la suppression');
      }
    }
  };

  const updateSizeStock = (colorId: number, size: number, quantity: number) => {
    setFormData((prev) => {
      const exists = prev.sizes.some((s) => s.colorId === colorId && s.size === size);
      return {
        ...prev,
        sizes: exists
          ? prev.sizes.map((s) => (s.colorId === colorId && s.size === size ? { ...s, quantity } : s))
          : [...prev.sizes, { id: 0, colorId, size, quantity }],
      };
    });
  };

  // Color management functions
  const handleOpenColorDialog = (shoe: Shoe) => {
    setColorShoe(shoe);
    setNewColor({ colorName: '', colorCode: '#000000', imageUrl: '' });
    setNewColorFile(null);
    setNewColorSizes(emptySizes());
    setIsColorDialogOpen(true);
  };

  const handleAddColor = async () => {
    if (!colorShoe || !newColor.colorName || !newColor.colorCode) {
      toast.error('Veuillez entrer un nom et une couleur');
      return;
    }

    if (!newColorFile) {
      toast.error('Veuillez sélectionner une image');
      return;
    }

    setIsUploading(true);
    try {
      // Upload image first
      const uploadResult = await shoesApi.uploadImage(newColorFile, newColor.colorName);
      if (!uploadResult.data) {
        toast.error('Erreur lors de l\'upload de l\'image');
        setIsUploading(false);
        return;
      }

      const response = await shoesApi.addColor(colorShoe.id, {
        colorName: newColor.colorName,
        colorCode: newColor.colorCode,
        imageUrl: uploadResult.data.imageUrl,
        sizes: newColorSizes.filter((x) => x.quantity > 0),
      });

      if (response.data) {
        setShoes((prev) =>
          prev.map((s) =>
            s.id === colorShoe.id
              ? { ...s, colors: [...(s.colors || []), response.data!] }
              : s
          )
        );
        setColorShoe((prev) => prev ? { ...prev, colors: [...(prev.colors || []), response.data!] } : null);
        setNewColor({ colorName: '', colorCode: '#000000', imageUrl: '' });
        setNewColorFile(null);
        const refreshed = await shoesApi.getAll();
        if (refreshed.data) setShoes(refreshed.data);
        toast.success('Couleur ajoutée !');
      } else {
        toast.error(response.error || 'Erreur lors de l\'ajout de la couleur');
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteColor = async (colorId: number) => {
    if (!colorShoe) return;
    
    const response = await shoesApi.deleteColor(colorShoe.id, colorId);
    if (!response.error) {
      setShoes((prev) =>
        prev.map((s) =>
          s.id === colorShoe.id
            ? { ...s, colors: (s.colors || []).filter((c) => c.id !== colorId) }
            : s
        )
      );
      setColorShoe((prev) => prev ? { ...prev, colors: (prev.colors || []).filter((c) => c.id !== colorId) } : null);
      toast.success('Couleur supprimée !');
    } else {
      toast.error(response.error || 'Erreur lors de la suppression');
    }
  };

  const thumbOf = (shoe: Shoe) => getImageUrl(shoe.colors?.[0]?.imageUrl || shoe.imageUrl);

  const stockBadge = (totalStock: number) =>
    `badge-stock ${totalStock === 0 ? 'badge-stock-out' : totalStock <= 10 ? 'badge-stock-low' : 'badge-stock-in'}`;

  const colorDots = (shoe: Shoe) =>
    shoe.colors && shoe.colors.length > 0 ? (
      <div className="flex gap-1 flex-wrap">
        {shoe.colors.map((color) => (
          <div
            key={color.id}
            className="w-6 h-6 rounded-full border-2 border-border"
            style={{ backgroundColor: color.colorCode }}
            title={color.colorName}
          />
        ))}
      </div>
    ) : (
      <span className="text-muted-foreground text-sm">Aucune couleur</span>
    );

  return (
    <div className="space-y-5 lg:space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-4xl text-foreground">Produits</h1>
          <p className="text-muted-foreground mt-1">{shoes.length} produits</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="btn-glow gap-2 h-12 sm:h-10 w-full sm:w-auto text-base sm:text-sm" onClick={handleOpenCreate}>
              <Plus className="h-5 w-5 sm:h-4 sm:w-4" />
              Ajouter un produit
            </Button>
          </DialogTrigger>
          <DialogContent className={`${responsiveDialog} sm:max-w-2xl`}>
            <DialogHeader className={dialogHeaderClass}>
              <DialogTitle className="font-display text-2xl">
                {editingShoe ? 'Modifier le produit' : 'Nouveau produit'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className={`${dialogBodyClass} space-y-6`}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Nom *</Label>
                    <Input
                      id="name"
                      className="h-12 md:h-10"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Air Max 90"
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="brand">Marque *</Label>
                    <div className="flex gap-2">
                      {isCustomBrand ? (
                        <Input
                          id="brand"
                          value={customBrand}
                          onChange={(e) => setCustomBrand(e.target.value)}
                          placeholder="Nouvelle marque"
                          className="flex-1 h-12 md:h-10"
                          autoComplete="off"
                        />
                      ) : (
                        <select
                          id="brand"
                          value={formData.brand}
                          onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                          className="flex-1 min-w-0 h-12 md:h-10 px-3 rounded-md border border-input bg-background text-foreground text-base md:text-sm"
                        >
                          <option value="">Sélectionner</option>
                          {brands.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-12 w-12 md:h-10 md:w-10 flex-shrink-0"
                        onClick={() => {
                          setIsCustomBrand(!isCustomBrand);
                          if (isCustomBrand) {
                            setCustomBrand('');
                          } else {
                            setFormData({ ...formData, brand: '' });
                          }
                        }}
                        title={isCustomBrand ? 'Choisir dans la liste' : 'Ajouter nouvelle marque'}
                        aria-label={isCustomBrand ? 'Choisir dans la liste' : 'Ajouter nouvelle marque'}
                      >
                        {isCustomBrand ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="price">Prix (DT) *</Label>
                  <Input
                    id="price"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    className="h-12 md:h-10"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    placeholder="159.99"
                  />
                </div>

                <div className="flex items-center justify-between gap-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                  <div className="min-w-0">
                    <Label htmlFor="isOriginal" className="text-base">Chaussure originale</Label>
                    <p className="text-sm text-muted-foreground">Affiche le badge « Original » sur le site.</p>
                  </div>
                  <Switch
                    id="isOriginal"
                    checked={formData.isOriginal}
                    onCheckedChange={(v) => setFormData({ ...formData, isOriginal: v })}
                  />
                </div>

                {editingShoe && (
                  <div className="space-y-4">
                    <Label>Stock par couleur et par taille</Label>
                    {editingShoe.colors.length === 0 && (
                      <p className="text-sm text-muted-foreground">Ajoutez d'abord une couleur (bouton palette).</p>
                    )}
                    {editingShoe.colors.map((color) => (
                      <div key={color.id} className="rounded-xl border border-border p-3 space-y-3">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full border-2 border-border" style={{ backgroundColor: color.colorCode }} />
                          <span className="font-medium text-foreground">{color.colorName}</span>
                        </div>
                        <SizeStockGrid
                          idPrefix={`stock-${color.id}`}
                          sizes={formData.sizes.filter((s) => s.colorId === color.id)}
                          onChange={(size, qty) => updateSizeStock(color.id, size, qty)}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {/* Couleurs : uniquement à la création (ensuite via le bouton palette) */}
                {!editingShoe && (
                  <div className="space-y-3 border-t border-border pt-4">
                    <Label className="flex items-center gap-2">
                      <Palette className="h-4 w-4" />
                      Couleurs * (au moins une)
                    </Label>

                    {formColors.length > 0 && (
                      <div className="space-y-2">
                        {formColors.map((color, index) => (
                          <div key={index} className="flex items-center gap-3 p-2 bg-secondary/30 rounded-lg">
                            {color.file && <FilePreview file={color.file} className="w-12 h-12 rounded-md object-cover flex-shrink-0" />}
                            <div
                              className="w-6 h-6 rounded-full border-2 border-border flex-shrink-0"
                              style={{ backgroundColor: color.colorCode }}
                            />
                            <span className="flex-1 min-w-0 text-sm truncate">{color.colorName} · {color.sizes.reduce((n, x) => n + x.quantity, 0)} paire(s)</span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive h-11 w-11 flex-shrink-0"
                              onClick={() => removeFormColor(index)}
                              aria-label={`Retirer ${color.colorName}`}
                            >
                              <X className="h-5 w-5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="rounded-lg border border-dashed border-border p-3 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Nom de la couleur</Label>
                          <Input
                            className="h-12 md:h-10"
                            value={newFormColor.colorName}
                            onChange={(e) => setNewFormColor({ ...newFormColor, colorName: e.target.value })}
                            placeholder="Noir, Rouge..."
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Teinte</Label>
                          <div className="flex gap-2">
                            <input
                              type="color"
                              value={newFormColor.colorCode}
                              onChange={(e) => setNewFormColor({ ...newFormColor, colorCode: e.target.value })}
                              className="w-12 h-12 md:h-10 md:w-10 rounded border border-border cursor-pointer bg-background flex-shrink-0"
                            />
                            <Input
                              value={newFormColor.colorCode}
                              onChange={(e) => setNewFormColor({ ...newFormColor, colorCode: e.target.value })}
                              className="flex-1 min-w-0 h-12 md:h-10"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs">Photo</Label>
                        <Input
                          type="file"
                          accept="image/*"
                          onChange={(e) => setNewFormColorFile(e.target.files?.[0] || null)}
                          className="hidden"
                          id="color-image-input"
                        />
                        <label
                          htmlFor="color-image-input"
                          className="flex items-center gap-3 min-h-12 px-3 py-2 rounded-md border border-input bg-background text-foreground cursor-pointer active:bg-secondary/50 hover:bg-secondary/50 transition-colors"
                        >
                          {newFormColorFile ? (
                            <FilePreview file={newFormColorFile} className="w-10 h-10 rounded object-cover flex-shrink-0" />
                          ) : (
                            <Upload className="h-5 w-5 flex-shrink-0" />
                          )}
                          <span className="text-sm truncate">
                            {newFormColorFile ? newFormColorFile.name : 'Prendre ou choisir une photo'}
                          </span>
                        </label>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs">Stock par taille pour cette couleur</Label>
                        <SizeStockGrid
                          idPrefix="new-color"
                          sizes={newFormColorSizes}
                          onChange={(size, qty) =>
                            setNewFormColorSizes((prev) => prev.map((x) => (x.size === size ? { ...x, quantity: qty } : x)))
                          }
                        />
                      </div>

                      <Button type="button" variant="secondary" onClick={addFormColor} className="w-full h-12 md:h-10">
                        <Plus className="h-4 w-4 mr-1" />
                        Ajouter cette couleur
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* Pied collant : les boutons restent visibles pendant le scroll */}
              <div className={`${dialogFooterClass} flex gap-3`}>
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 sm:flex-none h-12 sm:h-10"
                  onClick={() => {
                    setIsDialogOpen(false);
                    resetForm();
                  }}
                  disabled={isUploading}
                >
                  Annuler
                </Button>
                <Button type="submit" className="btn-glow flex-1 sm:flex-none h-12 sm:h-10" disabled={isUploading}>
                  {isUploading ? 'Envoi en cours...' : editingShoe ? 'Mettre à jour' : 'Créer le produit'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Recherche */}
      <div className="relative sm:max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Rechercher un produit..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10 h-12 md:h-10"
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader />
        </div>
      ) : filteredShoes.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-10 text-center text-muted-foreground">
          {shoes.length === 0 ? 'Aucun produit pour le moment.' : 'Aucun produit ne correspond à la recherche.'}
        </div>
      ) : (
        <>
          {/* Mobile : cartes */}
          <ul className="md:hidden space-y-3">
            {filteredShoes.map((shoe) => {
              const totalStock = shoe.sizes.reduce((sum, s) => sum + s.quantity, 0);
              return (
                <li key={shoe.id} className="bg-card border border-border rounded-xl p-3">
                  <div className="flex gap-3">
                    <img src={thumbOf(shoe)} alt={shoe.name} className="w-20 h-20 rounded-lg object-cover flex-shrink-0 bg-secondary/30" />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <p className="font-semibold text-foreground leading-tight">{shoe.name}</p>
                      {shoe.isOriginal && <OriginalBadge size="sm" />}
                      <p className="text-sm text-muted-foreground">
                        {shoe.brand} · <span className="text-foreground font-medium">{shoe.price.toFixed(2)} DT</span>
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        {colorDots(shoe)}
                        <span className={stockBadge(totalStock)}>
                          {totalStock === 0 ? 'Rupture' : `${totalStock} en stock`}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-border">
                    <Button variant="outline" className="h-11 gap-1.5 px-2" onClick={() => handleOpenColorDialog(shoe)}>
                      <Palette className="h-4 w-4" />
                      Couleurs
                    </Button>
                    <Button variant="outline" className="h-11 gap-1.5 px-2" onClick={() => handleOpenEdit(shoe)}>
                      <Pencil className="h-4 w-4" />
                      Modifier
                    </Button>
                    <Button
                      variant="outline"
                      className="h-11 gap-1.5 px-2 text-destructive hover:text-destructive"
                      onClick={() => handleDelete(shoe.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                      Suppr.
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Écran large : tableau */}
          <div className="hidden md:block bg-card border border-border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-secondary/30">
                    {['Produit', 'Marque', 'Prix', 'Couleurs', 'Stock total'].map((h) => (
                      <th key={h} className="text-left p-4 text-muted-foreground font-medium text-sm">
                        {h}
                      </th>
                    ))}
                    <th className="text-right p-4 text-muted-foreground font-medium text-sm">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredShoes.map((shoe) => {
                    const totalStock = shoe.sizes.reduce((sum, s) => sum + s.quantity, 0);
                    return (
                      <tr key={shoe.id} className="border-b border-border last:border-0">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <img src={thumbOf(shoe)} alt={shoe.name} className="w-12 h-12 rounded-lg object-cover" />
                            <span className="font-medium text-foreground">{shoe.name}</span>
                            {shoe.isOriginal && <OriginalBadge size="sm" />}
                          </div>
                        </td>
                        <td className="p-4 text-muted-foreground">{shoe.brand}</td>
                        <td className="p-4 text-foreground">{shoe.price.toFixed(2)} DT</td>
                        <td className="p-4">{colorDots(shoe)}</td>
                        <td className="p-4">
                          <span className={stockBadge(totalStock)}>{totalStock}</span>
                        </td>
                        <td className="p-4">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="icon" onClick={() => handleOpenColorDialog(shoe)} title="Gérer les couleurs">
                              <Palette className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => handleOpenEdit(shoe)} title="Modifier">
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDelete(shoe.id)}
                              title="Supprimer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Gestion des couleurs d'un produit existant */}
      <Dialog open={isColorDialogOpen} onOpenChange={setIsColorDialogOpen}>
        <DialogContent className={`${responsiveDialog} sm:max-w-lg`}>
          <DialogHeader className={dialogHeaderClass}>
            <DialogTitle>Couleurs · {colorShoe?.name}</DialogTitle>
          </DialogHeader>

          <div className={`${dialogBodyClass} space-y-5`}>
            {colorShoe?.colors && colorShoe.colors.length > 0 && (
              <div className="space-y-2">
                <Label>Couleurs existantes</Label>
                <div className="space-y-2">
                  {colorShoe.colors.map((color) => (
                    <div key={color.id} className="flex items-center gap-3 p-2 bg-secondary/30 rounded-lg">
                      <img src={getImageUrl(color.imageUrl)} alt={color.colorName} className="w-12 h-12 object-cover rounded flex-shrink-0" />
                      <div
                        className="w-6 h-6 rounded-full border-2 border-border flex-shrink-0"
                        style={{ backgroundColor: color.colorCode }}
                      />
                      <span className="flex-1 min-w-0 truncate">{color.colorName}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive h-11 w-11 flex-shrink-0"
                        onClick={() => handleDeleteColor(color.id)}
                        aria-label={`Supprimer ${color.colorName}`}
                      >
                        <Trash2 className="h-5 w-5" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3 pt-4 border-t border-border">
              <Label>Ajouter une couleur</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="colorName" className="text-xs">Nom</Label>
                  <Input
                    id="colorName"
                    className="h-12 md:h-10"
                    value={newColor.colorName}
                    onChange={(e) => setNewColor({ ...newColor, colorName: e.target.value })}
                    placeholder="Rouge, Bleu..."
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="colorCode" className="text-xs">Teinte</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      id="colorCode"
                      value={newColor.colorCode}
                      onChange={(e) => setNewColor({ ...newColor, colorCode: e.target.value })}
                      className="w-12 h-12 md:h-10 md:w-10 rounded border border-border cursor-pointer bg-background flex-shrink-0"
                    />
                    <Input
                      value={newColor.colorCode}
                      onChange={(e) => setNewColor({ ...newColor, colorCode: e.target.value })}
                      placeholder="#FF0000"
                      className="flex-1 min-w-0 h-12 md:h-10"
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Photo *</Label>
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setNewColorFile(e.target.files?.[0] || null)}
                  className="hidden"
                  id="dialog-color-image-input"
                />
                <label
                  htmlFor="dialog-color-image-input"
                  className="flex items-center gap-3 min-h-12 px-3 py-2 rounded-md border border-input bg-background text-foreground cursor-pointer active:bg-secondary/50 hover:bg-secondary/50 transition-colors"
                >
                  {newColorFile ? (
                    <FilePreview file={newColorFile} className="w-10 h-10 rounded object-cover flex-shrink-0" />
                  ) : (
                    <Upload className="h-5 w-5 flex-shrink-0" />
                  )}
                  <span className="text-sm truncate">
                    {newColorFile ? newColorFile.name : 'Prendre ou choisir une photo'}
                  </span>
                </label>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Stock par taille pour cette couleur</Label>
                <SizeStockGrid
                  idPrefix="dialog-color"
                  sizes={newColorSizes}
                  onChange={(size, qty) =>
                    setNewColorSizes((prev) => prev.map((x) => (x.size === size ? { ...x, quantity: qty } : x)))
                  }
                />
              </div>
            </div>
          </div>

          <div className={dialogFooterClass}>
            <Button onClick={handleAddColor} disabled={isUploading} className="w-full h-12 sm:h-10">
              {isUploading ? (
                'Envoi en cours...'
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  Ajouter la couleur
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminProducts;
