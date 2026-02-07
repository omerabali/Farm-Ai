import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { useAnimals } from '@/hooks/useAnimals';
import { supabase } from '@/integrations/supabase/client';
import { Plus, Stethoscope, Loader2, Calendar as CalendarIcon, DollarSign, Activity, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';

interface HealthRecord {
    id: string;
    animal_id: string;
    date: string;
    type: 'muayene' | 'tedavi' | 'ameliyat' | 'diger';
    description: string;
    diagnosis?: string;
    treatment_notes?: string;
    cost?: number;
    veterinarian_name?: string;
    next_checkup_date?: string;
    animal?: {
        ear_tag: string;
        breed: string;
    };
}

export default function HealthHistory() {
    const { animals } = useAnimals();
    const { toast } = useToast();
    const [records, setRecords] = useState<HealthRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    // Form state
    const [selectedAnimalId, setSelectedAnimalId] = useState('');
    const [type, setType] = useState('muayene');
    const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [description, setDescription] = useState('');
    const [diagnosis, setDiagnosis] = useState('');
    const [notes, setNotes] = useState('');
    const [cost, setCost] = useState('');
    const [vetName, setVetName] = useState('');

    // Initial fetch
    useEffect(() => {
        fetchRecords();
    }, []);

    const fetchRecords = async () => {
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('health_records')
                .select(`
          *,
          animal:animals(ear_tag, breed)
        `)
                .order('date', { ascending: false });

            if (error) {
                console.error('Error fetching health records:', error);
                if (error.code === '42P01') {
                    toast({
                        title: 'Tablo Bulunamadı',
                        description: 'Lütfen SUPABASE_SETUP.sql dosyasını çalıştırın.',
                        variant: 'destructive',
                    });
                }
            } else {
                setRecords((data as any) || []);
            }
        } catch (error) {
            console.error('Unexpected error:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedAnimalId || !type || !date || !description) {
            toast({
                title: 'Eksik Bilgi',
                description: 'Lütfen zorunlu alanları doldurun.',
                variant: 'destructive',
            });
            return;
        }

        setSubmitting(true);
        try {
            const { error } = await supabase
                .from('health_records')
                .insert({
                    animal_id: selectedAnimalId,
                    date,
                    type,
                    description,
                    diagnosis: diagnosis || null,
                    treatment_notes: notes || null,
                    cost: cost ? parseFloat(cost) : 0,
                    veterinarian_name: vetName || null,
                    user_id: (await supabase.auth.getUser()).data.user?.id,
                });

            if (error) throw error;

            toast({
                title: 'Kayıt Eklendi',
                description: 'Sağlık kaydı başarıyla oluşturuldu.',
            });

            setDialogOpen(false);
            resetForm();
            fetchRecords();
        } catch (error) {
            console.error('Error adding record:', error);
            toast({
                title: 'Hata',
                description: 'Kayıt eklenirken bir hata oluştu.',
                variant: 'destructive',
            });
        } finally {
            setSubmitting(false);
        }
    };

    const resetForm = () => {
        setSelectedAnimalId('');
        setType('muayene');
        setDate(format(new Date(), 'yyyy-MM-dd'));
        setDescription('');
        setDiagnosis('');
        setNotes('');
        setCost('');
        setVetName('');
    };

    const getTypeLabel = (type: string) => {
        const types: Record<string, string> = {
            muayene: 'Muayene',
            tedavi: 'Tedavi',
            ameliyat: 'Ameliyat',
            diger: 'Diğer'
        };
        return types[type] || type;
    };

    const getTypeColor = (type: string) => {
        const colors: Record<string, string> = {
            muayene: 'bg-blue-100 text-blue-800',
            tedavi: 'bg-green-100 text-green-800',
            ameliyat: 'bg-red-100 text-red-800',
            diger: 'bg-gray-100 text-gray-800'
        };
        return colors[type] || 'bg-gray-100 text-gray-800';
    };

    return (
        <MainLayout>
            <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-foreground">Sağlık Geçmişi</h1>
                        <p className="text-muted-foreground mt-1">
                            Hastalık, tedavi ve veteriner kayıtları
                        </p>
                    </div>
                    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                        <DialogTrigger asChild>
                            <Button size="lg" className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                <Plus className="w-5 h-5 mr-2" />
                                Yeni Sağlık Kaydı
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl">
                            <DialogHeader>
                                <DialogTitle>Yeni Sağlık Kaydı Ekle</DialogTitle>
                                <DialogDescription>
                                    Veteriner ziyareti veya tedavi detaylarını girin.
                                </DialogDescription>
                            </DialogHeader>
                            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>Hayvan</Label>
                                        <Select value={selectedAnimalId} onValueChange={setSelectedAnimalId}>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Hayvan Seçin" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {animals.map(animal => (
                                                    <SelectItem key={animal.id} value={animal.id}>
                                                        {animal.ear_tag} ({animal.breed})
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>İşlem Türü</Label>
                                        <Select value={type} onValueChange={setType}>
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="muayene">Muayene</SelectItem>
                                                <SelectItem value="tedavi">Tedavi</SelectItem>
                                                <SelectItem value="ameliyat">Ameliyat</SelectItem>
                                                <SelectItem value="diger">Diğer</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="date">Tarih</Label>
                                        <Input
                                            id="date"
                                            type="date"
                                            value={date}
                                            onChange={e => setDate(e.target.value)}
                                            required
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="cost">Maliyet (TL)</Label>
                                        <Input
                                            id="cost"
                                            type="number"
                                            placeholder="0.00"
                                            value={cost}
                                            onChange={e => setCost(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="vetName">Veteriner Adı</Label>
                                    <Input
                                        id="vetName"
                                        placeholder="Veteriner Hekim Adı"
                                        value={vetName}
                                        onChange={e => setVetName(e.target.value)}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="description">Şikayet / Açıklama *</Label>
                                    <Input
                                        id="description"
                                        placeholder="Örn: Yüksek ateş, iştahsızlık"
                                        value={description}
                                        onChange={e => setDescription(e.target.value)}
                                        required
                                    />
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="diagnosis">Teşhis</Label>
                                        <Input
                                            id="diagnosis"
                                            placeholder="Konulan teşhis"
                                            value={diagnosis}
                                            onChange={e => setDiagnosis(e.target.value)}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="notes">Yapılan Tedavi / İlaçlar</Label>
                                        <Input
                                            id="notes"
                                            placeholder="Kullanılan ilaçlar..."
                                            value={notes}
                                            onChange={e => setNotes(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <DialogFooter className="mt-4">
                                    <Button type="button" variant="ghost" onClick={() => setDialogOpen(false)}>İptal</Button>
                                    <Button type="submit" disabled={submitting} className="bg-destructive hover:bg-destructive/90 text-white">
                                        {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                                        Kaydet
                                    </Button>
                                </DialogFooter>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>

                {/* List of records */}
                <div className="grid gap-4">
                    {loading ? (
                        <div className="flex justify-center py-12">
                            <Loader2 className="w-8 h-8 animate-spin text-primary" />
                        </div>
                    ) : records.length === 0 ? (
                        <Card className="text-center py-12">
                            <div className="flex flex-col items-center justify-center text-muted-foreground">
                                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-4">
                                    <Activity className="w-6 h-6" />
                                </div>
                                <h3 className="text-lg font-semibold text-foreground">Kayıt Bulunamadı</h3>
                                <p className="mb-4">İşlenmiş bir sağlık kaydı yok.</p>
                                <Button onClick={() => setDialogOpen(true)} variant="outline">İlk Kaydı Ekle</Button>
                            </div>
                        </Card>
                    ) : (
                        records.map((record) => (
                            <Card key={record.id} className="cursor-pointer hover:shadow-md transition-shadow">
                                <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                                    <div className="flex items-start gap-4">
                                        <div className={`p-2 rounded-full ${getTypeColor(record.type)}`}>
                                            <Stethoscope className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <CardTitle className="text-base font-bold">
                                                {record.description}
                                            </CardTitle>
                                            <CardDescription className="text-sm mt-1 flex items-center gap-2">
                                                <span className="font-semibold text-foreground">{record.animal?.ear_tag}</span>
                                                <span>•</span>
                                                <span>{record.veterinarian_name || 'Veteriner Belirtilmemiş'}</span>
                                            </CardDescription>
                                        </div>
                                    </div>
                                    <span className={`px-2 py-1 rounded text-xs font-semibold uppercase ${getTypeColor(record.type)}`}>
                                        {getTypeLabel(record.type)}
                                    </span>
                                </CardHeader>
                                <CardContent>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                                        <div className="space-y-1">
                                            <p className="text-xs text-muted-foreground">Teşhis</p>
                                            <p className="text-sm font-medium">{record.diagnosis || '-'}</p>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-xs text-muted-foreground">Tedavi</p>
                                            <p className="text-sm font-medium">{record.treatment_notes || '-'}</p>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-xs text-muted-foreground">Tarih</p>
                                            <p className="text-sm font-medium">{format(new Date(record.date), 'd MMMM yyyy', { locale: tr })}</p>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-xs text-muted-foreground">Maliyet</p>
                                            <p className="text-sm font-medium text-destructive">
                                                {record.cost ? `₺${record.cost}` : 'Ücretsiz'}
                                            </p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))
                    )}
                </div>
            </div>
        </MainLayout>
    );
}
