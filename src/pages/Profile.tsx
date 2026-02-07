import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { User, Bell, Loader2, Save, Mail, Lock, Key } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Profile {
  id: string;
  user_id: string;
  full_name: string | null;
  farm_name: string | null;
  phone: string | null;
  email_notifications_enabled: boolean;
  notification_preferences: any;
}

export default function Profile() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);

  // Profile Update State
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);

  // Password Update State
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  // Email Update State
  const [newEmail, setNewEmail] = useState('');
  const [emailSaving, setEmailSaving] = useState(false);

  useEffect(() => {
    if (user) {
      fetchProfile();
    }
  }, [user]);

  const fetchProfile = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user?.id)
        .single();

      if (error) throw error;

      const prefs = data.notification_preferences as any || {};

      setProfile({
        ...data,
        email_notifications_enabled: prefs.email_notifications_enabled || false,
        notification_preferences: prefs,
      } as Profile);
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!profile || !user) return;

    setSaving(true);
    try {
      const updatedPrefs = {
        ...profile.notification_preferences,
        email_notifications_enabled: profile.email_notifications_enabled
      };

      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: profile.full_name,
          farm_name: profile.farm_name,
          phone: profile.phone,
          notification_preferences: updatedPrefs,
        })
        .eq('user_id', user.id);

      if (error) throw error;

      toast({
        title: 'Profil güncellendi! ✅',
        description: 'Bilgileriniz başarıyla kaydedildi.',
      });
    } catch (error) {
      console.error('Error saving profile:', error);
      toast({
        title: 'Hata',
        description: 'Profil kaydedilirken bir hata oluştu.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (password !== confirmPassword) {
      toast({
        title: 'Hata',
        description: 'Şifreler eşleşmiyor.',
        variant: 'destructive'
      });
      return;
    }

    if (password.length < 6) {
      toast({
        title: 'Hata',
        description: 'Şifre en az 6 karakter olmalıdır.',
        variant: 'destructive'
      });
      return;
    }

    setPasswordSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: password });

      if (error) throw error;

      toast({
        title: 'Başarılı',
        description: 'Şifreniz güncellendi.',
      });
      setPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      toast({
        title: 'Hata',
        description: error.message || 'Şifre güncellenemedi.',
        variant: 'destructive'
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleChangeEmail = async () => {
    if (!newEmail || !newEmail.includes('@')) {
      toast({
        title: 'Hata',
        description: 'Geçerli bir e-posta giriniz.',
        variant: 'destructive'
      });
      return;
    }

    setEmailSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: newEmail });
      if (error) throw error;

      toast({
        title: 'Onay E-postası Gönderildi',
        description: 'Lütfen yeni e-posta adresinize gelen onay linkine tıklayın.',
      });
      setNewEmail('');
    } catch (error: any) {
      toast({
        title: 'Hata',
        description: error.message || 'E-posta güncellenemedi.',
        variant: 'destructive'
      });
    } finally {
      setEmailSaving(false);
    }
  };

  const updateField = (field: keyof Profile, value: any) => {
    if (!profile) return;
    setProfile({ ...profile, [field]: value });
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-6 max-w-4xl mx-auto">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Profil Ayarları</h1>
          <p className="text-muted-foreground mt-1">
            Hesap bilgilerinizi ve güvenlik ayarlarınızı yönetin
          </p>
        </div>

        <Tabs defaultValue="general" className="w-full">
          <TabsList className="grid w-full grid-cols-2 lg:w-[400px]">
            <TabsTrigger value="general">Genel Bilgiler</TabsTrigger>
            <TabsTrigger value="security">Güvenlik</TabsTrigger>
          </TabsList>

          <TabsContent value="general" className="space-y-6 mt-6">
            {/* Personal Information */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5" />
                  Kişisel Bilgiler
                </CardTitle>
                <CardDescription>
                  Temel hesap bilgileriniz
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="fullName">Ad Soyad</Label>
                    <Input
                      id="fullName"
                      value={profile?.full_name || ''}
                      onChange={(e) => updateField('full_name', e.target.value)}
                      placeholder="Adınız Soyadınız"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="farmName">Çiftlik Adı</Label>
                    <Input
                      id="farmName"
                      value={profile?.farm_name || ''}
                      onChange={(e) => updateField('farm_name', e.target.value)}
                      placeholder="Çiftliğinizin adı"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="currentEmail">Mevcut E-posta</Label>
                  <Input
                    id="currentEmail"
                    value={user?.email || ''}
                    disabled
                    className="bg-muted"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Telefon Numarası</Label>
                  <div className="flex gap-2">
                    <span className="flex items-center px-3 bg-muted rounded-lg text-sm text-muted-foreground border">
                      +90
                    </span>
                    <Input
                      id="phone"
                      value={profile?.phone?.replace(/^\+90/, '') || ''}
                      onChange={(e) => updateField('phone', e.target.value.replace(/\D/g, ''))}
                      placeholder="5XX XXX XX XX"
                      className="flex-1"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Email Notifications */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="w-5 h-5" />
                  E-posta Bildirimleri
                </CardTitle>
                <CardDescription>
                  Günlük özet ve hatırlatmaları e-posta ile alın
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-primary" />
                      E-posta Bildirimleri
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Günlük özet ve hatırlatmaları e-posta ile al
                    </p>
                  </div>
                  <Switch
                    checked={profile?.email_notifications_enabled || false}
                    onCheckedChange={(checked) => updateField('email_notifications_enabled', checked)}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Save Button */}
            <div className="flex justify-end">
              <Button onClick={handleSaveProfile} disabled={saving} size="lg" className="bg-green-700 hover:bg-green-800">
                {saving ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-2" />
                )}
                Değişiklikleri Kaydet
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="security" className="space-y-6 mt-6">
            {/* Password Change */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lock className="w-5 h-5" />
                  Şifre Değiştir
                </CardTitle>
                <CardDescription>
                  Hesabınızın güvenliği için güçlü bir şifre kullanın.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="newPassword">Yeni Şifre</Label>
                  <Input
                    id="newPassword"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="******"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Yeni Şifre (Tekrar)</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="******"
                  />
                </div>
                <div className="flex justify-end">
                  <Button onClick={handleChangePassword} disabled={passwordSaving} variant="outline">
                    {passwordSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Key className="w-4 h-4 mr-2" />}
                    Şifreyi Güncelle
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Email Change */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="w-5 h-5" />
                  E-posta Değiştir
                </CardTitle>
                <CardDescription>
                  E-posta adresinizi değiştirdiğinizde, yeni adresinize bir doğrulama bağlantısı gönderilecektir.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="newEmail">Yeni E-posta Adresi</Label>
                  <Input
                    id="newEmail"
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="ornek@email.com"
                  />
                </div>
                <div className="flex justify-end">
                  <Button onClick={handleChangeEmail} disabled={emailSaving} variant="outline">
                    {emailSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Mail className="w-4 h-4 mr-2" />}
                    E-posta Değiştir
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
