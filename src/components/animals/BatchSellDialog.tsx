import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ShoppingCart, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { Animal } from '@/hooks/useAnimals';

interface BatchSellDialogProps {
    animals: Animal[];
    onBatchSell: (data: { animal_ids: string[]; sold_to: string; sold_date: string; sold_price: number; notes?: string }) => Promise<void>;
}

const ANIMAL_TYPE_LABELS: Record<string, string> = {
    'inek': 'İnek',
    'koyun': 'Koyun',
    'keçi': 'Keçi',
    'manda': 'Manda',
    'at': 'At',
    'diğer': 'Diğer',
};

export function BatchSellDialog({ animals, onBatchSell }: BatchSellDialogProps) {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [selectedAnimalIds, setSelectedAnimalIds] = useState<string[]>([]);
    const [filterType, setFilterType] = useState<string>('all');

    const [formData, setFormData] = useState({
        sold_to: '',
        sold_date: format(new Date(), 'yyyy-MM-dd'),
        unit_price: '',
        notes: '',
    });

    const activeAnimals = animals.filter(a => a.status === 'aktif' || !a.status);

    const filteredAnimals = filterType === 'all'
        ? activeAnimals
        : activeAnimals.filter(a => a.type === filterType);

    const toggleAnimal = (id: string) => {
        setSelectedAnimalIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const selectAll = () => {
        if (selectedAnimalIds.length === filteredAnimals.length) {
            setSelectedAnimalIds([]);
        } else {
            setSelectedAnimalIds(filteredAnimals.map(a => a.id));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (selectedAnimalIds.length === 0) return;

        setLoading(true);
        try {
            // Calculate price per animal if total provided?
            // I'll just use the unit price entered.
            const unitPrice = parseFloat(formData.unit_price);

            await onBatchSell({
                animal_ids: selectedAnimalIds,
                sold_to: formData.sold_to,
                sold_date: formData.sold_date,
                sold_price: unitPrice, // Sending unit price, logic handler should apply to all
                notes: formData.notes || undefined,
            });
            setOpen(false);
            setSelectedAnimalIds([]);
            setFormData({
                sold_to: '',
                sold_date: format(new Date(), 'yyyy-MM-dd'),
                unit_price: '',
                notes: '',
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className="gap-2 border-green-200 hover:bg-green-50 text-green-700">
                    <ShoppingCart className="w-4 h-4" />
                    Toplu Satış
                </Button>
            </DialogTrigger>
            <DialogContent className="bg-popover sm:max-w-[600px]">
                <DialogHeader>
                    <DialogTitle>Toplu Hayvan Satışı</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Türe Göre Filtrele</Label>
                            <Select value={filterType} onValueChange={setFilterType}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-popover">
                                    <SelectItem value="all">Tümü</SelectItem>
                                    {Object.entries(ANIMAL_TYPE_LABELS).map(([value, label]) => (
                                        <SelectItem key={value} value={value}>{label}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Satış Tarihi *</Label>
                            <Input
                                type="date"
                                value={formData.sold_date}
                                onChange={(e) => setFormData({ ...formData, sold_date: e.target.value })}
                                required
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <Label>Satılacak Hayvanlar ({selectedAnimalIds.length} seçili)</Label>
                            <Button type="button" variant="ghost" size="sm" onClick={selectAll}>
                                {selectedAnimalIds.length === filteredAnimals.length ? 'Tümünü Kaldır' : 'Tümünü Seç'}
                            </Button>
                        </div>
                        <ScrollArea className="h-[200px] border rounded-lg p-3">
                            <div className="space-y-2">
                                {filteredAnimals.map((animal) => (
                                    <div
                                        key={animal.id}
                                        className="flex items-center gap-3 p-2 hover:bg-muted rounded-lg cursor-pointer"
                                        onClick={() => toggleAnimal(animal.id)}
                                    >
                                        <Checkbox
                                            checked={selectedAnimalIds.includes(animal.id)}
                                            onCheckedChange={() => toggleAnimal(animal.id)}
                                        />
                                        <span className="font-medium">{animal.ear_tag}</span>
                                        <span className="text-sm text-muted-foreground">
                                            {ANIMAL_TYPE_LABELS[animal.type]} • {animal.breed}
                                        </span>
                                    </div>
                                ))}
                                {filteredAnimals.length === 0 && (
                                    <p className="text-center text-muted-foreground py-4">Satılabilir hayvan bulunamadı</p>
                                )}
                            </div>
                        </ScrollArea>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Alıcı Bilgisi *</Label>
                            <Input
                                placeholder="Alıcı adı veya firma"
                                value={formData.sold_to}
                                onChange={(e) => setFormData({ ...formData, sold_to: e.target.value })}
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Birim Fiyat (₺) *</Label>
                            <Input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="Hayvan başı fiyat"
                                value={formData.unit_price}
                                onChange={(e) => setFormData({ ...formData, unit_price: e.target.value })}
                                required
                            />
                            {selectedAnimalIds.length > 0 && formData.unit_price && (
                                <p className="text-xs text-muted-foreground text-right">
                                    Toplam: {new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(parseFloat(formData.unit_price) * selectedAnimalIds.length)}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>Notlar</Label>
                        <Textarea
                            placeholder="Satış ile ilgili notlar..."
                            value={formData.notes}
                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                            rows={2}
                        />
                    </div>

                    <div className="flex gap-3 pt-4">
                        <Button type="button" variant="outline" className="flex-1" onClick={() => setOpen(false)}>
                            İptal
                        </Button>
                        <Button
                            type="submit"
                            variant="default" // Greenish usually
                            className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                            disabled={loading || selectedAnimalIds.length === 0}
                        >
                            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Satışı Tamamla'}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
