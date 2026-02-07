import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
    Search,
    Filter,
    Calendar,
    DollarSign,
    Skull,
    History
} from 'lucide-react';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { format } from 'date-fns';
import { tr } from 'date-fns/locale';

interface ExitedAnimal {
    id: string;
    ear_tag: string;
    breed: string;
    gender: string;
    birth_date: string;
    status: 'sold' | 'deceased';
    sold_date?: string;
    sold_price?: number;
    sold_to?: string;
    death_date?: string;
    death_reason?: string;
    image_url?: string;
}

export default function ExitedAnimals() {
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState<string>('all');

    const { data: animals, isLoading } = useQuery({
        queryKey: ['exited-animals'],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('animals')
                .select('*')
                .in('status', ['sold', 'deceased'])
                .order('updated_at', { ascending: false });

            if (error) throw error;
            return data as ExitedAnimal[];
        }
    });

    const filteredAnimals = animals?.filter(animal => {
        const matchesSearch =
            animal.ear_tag.toLowerCase().includes(searchTerm.toLowerCase()) ||
            animal.breed?.toLowerCase().includes(searchTerm.toLowerCase());

        if (filterType === 'all') return matchesSearch;
        if (filterType === 'sold') return matchesSearch && animal.status === 'sold';
        if (filterType === 'deceased') return matchesSearch && animal.status === 'deceased';

        return matchesSearch;
    });

    const totalSoldIncome = animals
        ?.filter(a => a.status === 'sold')
        .reduce((sum, a) => sum + (a.sold_price || 0), 0) || 0;

    return (
        <MainLayout>
            <div className="space-y-6 animate-fade-in">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
                            <History className="h-8 w-8" />
                            Çıkış Yapan Hayvanlar
                        </h1>
                        <p className="text-muted-foreground">Satılan ve ölen hayvanların kayıtları</p>
                    </div>

                    <Card className="bg-green-50 border-green-200">
                        <CardContent className="p-4 flex items-center gap-4">
                            <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                                <DollarSign className="h-6 w-6 text-green-600" />
                            </div>
                            <div>
                                <p className="text-sm text-green-600 font-medium">Toplam Satış Geliri</p>
                                <p className="text-xl font-bold text-green-700">
                                    {new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(totalSoldIncome)}
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Filters */}
                <div className="flex flex-col md:flex-row gap-4">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Küpe no veya rk ara..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-10"
                        />
                    </div>
                    <div className="flex gap-2">
                        <Button
                            variant={filterType === 'sold' ? 'default' : 'outline'}
                            onClick={() => setFilterType(filterType === 'sold' ? 'all' : 'sold')}
                            className="gap-2"
                        >
                            <DollarSign className="h-4 w-4" />
                            Satılan ({animals?.filter(a => a.status === 'sold').length || 0})
                        </Button>
                        <Button
                            variant={filterType === 'deceased' ? 'destructive' : 'outline'}
                            onClick={() => setFilterType(filterType === 'deceased' ? 'all' : 'deceased')}
                            className={filterType !== 'deceased' ? "hover:text-destructive hover:border-destructive" : "gap-2"}
                        >
                            <Skull className="h-4 w-4" />
                            Ölen ({animals?.filter(a => a.status === 'deceased').length || 0})
                        </Button>
                    </div>
                </div>

                {/* List */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredAnimals?.map((animal) => (
                        <Card key={animal.id} className={`border-l-4 ${animal.status === 'sold' ? 'border-l-green-500 bg-green-50/30' : 'border-l-red-500 bg-red-50/30'}`}>
                            <CardHeader className="pb-2">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <CardTitle className="text-xl font-bold flex items-center gap-2">
                                            {animal.ear_tag}
                                            <Badge variant={animal.status === 'sold' ? "secondary" : "destructive"}>
                                                {animal.status === 'sold' ? 'Satıldı' : 'Öldü'}
                                            </Badge>
                                        </CardTitle>
                                        <p className="text-muted-foreground text-sm uppercase mt-1">{animal.breed}</p>
                                    </div>
                                    {animal.status === 'sold' && (
                                        <Badge variant="outline" className="bg-green-100 text-green-800 border-green-200">
                                            {new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(animal.sold_price || 0)}
                                        </Badge>
                                    )}
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="grid grid-cols-2 gap-2 text-sm">
                                    {animal.status === 'sold' ? (
                                        <>
                                            <div className="flex items-center gap-2 text-muted-foreground">
                                                <Calendar className="h-4 w-4" />
                                                <span>Satış Tarihi:</span>
                                            </div>
                                            <span className="font-medium">
                                                {animal.sold_date ? format(new Date(animal.sold_date), 'd MMM yyyy', { locale: tr }) : '-'}
                                            </span>

                                            <div className="flex items-center gap-2 text-muted-foreground">
                                                <UserIcon className="h-4 w-4" />
                                                <span>Alıcı:</span>
                                            </div>
                                            <span className="font-medium">{animal.sold_to || '-'}</span>
                                        </>
                                    ) : (
                                        <>
                                            <div className="flex items-center gap-2 text-muted-foreground">
                                                <Calendar className="h-4 w-4" />
                                                <span>Ölüm Tarihi:</span>
                                            </div>
                                            <span className="font-medium">
                                                {animal.death_date ? format(new Date(animal.death_date), 'd MMM yyyy', { locale: tr }) : '-'}
                                            </span>

                                            <div className="flex items-center gap-2 text-muted-foreground">
                                                <AlertCircle className="h-4 w-4" />
                                                <span>Sebep:</span>
                                            </div>
                                            <span className="font-medium text-destructive">{animal.death_reason || '-'}</span>
                                        </>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    ))}

                    {filteredAnimals?.length === 0 && (
                        <div className="col-span-full text-center py-12 text-muted-foreground">
                            <History className="h-12 w-12 mx-auto mb-4 opacity-20" />
                            <p>Kayıt bulunamadı.</p>
                        </div>
                    )}
                </div>
            </div>
        </MainLayout>
    );
}

function UserIcon(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
        </svg>
    )
}

function AlertCircle(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" x2="12" y1="8" y2="12" />
            <line x1="12" x2="12.01" y1="16" y2="16" />
        </svg>
    )
}
