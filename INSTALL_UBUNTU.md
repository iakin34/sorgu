# Ubuntu 24.04 Kurulum Rehberi - Upbit API Monitor

Bu rehber, Upbit API Monitor uygulamasını Ubuntu 24.04 sunucunuza **root kullanıcısı** olarak `/home/sorgu` dizinine GitHub'dan klonlayıp systemd servisi olarak çalıştırmanız için adım adım talimatlar içerir.

## Sistem Gereksinimleri

- Ubuntu 24.04 LTS
- Root erişimi
- İnternet bağlantısı
- En az 512MB RAM
- 500 adet SOCKS5 proxy listesi
- Git (otomatik kurulacak)

## Hızlı Kurulum Özeti

```bash
# 1. Node.js ve Git kur
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs git

# 2. Projeyi GitHub'dan klonla
cd /home
git clone https://github.com/iakin34/sorgu.git
cd sorgu

# 3. Bağımlılıkları kur
npm install

# 4. .env dosyasını oluştur (500 proxy ekle)
nano .env

# 5. Systemd servisi oluştur
nano /etc/systemd/system/upbit-monitor.service
systemctl daemon-reload
systemctl enable upbit-monitor
systemctl start upbit-monitor

# 6. Durumu kontrol et
systemctl status upbit-monitor
```

## Adım 1: Node.js Kurulumu

Ubuntu 24.04'e Node.js 20.x kurulumu:

```bash
# Root kullanıcısı olarak giriş yapın
sudo su -

# Sistem paketlerini güncelleyin
apt update && apt upgrade -y

# NodeSource repository ekleyin
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -

# Node.js ve npm'i kurun
apt install -y nodejs

# Kurulumu doğrulayın
node --version    # v20.x.x görmelisiniz
npm --version     # 10.x.x görmelisiniz
```

## Adım 2: GitHub'dan Projeyi İndirin

```bash
# /home dizinine gidin
cd /home

# GitHub repository'den projeyi klonlayın
git clone https://github.com/iakin34/sorgu.git

# Proje dizinine gidin
cd sorgu
```

**Not:** Eğer git kurulu değilse:
```bash
apt install -y git
```

## Adım 3: Bağımlılıkları Kurun

```bash
cd /home/sorgu

# Gerekli npm paketlerini kurun
npm install
```

## Adım 4: .env Dosyası Oluşturun

500 adet proxy'nizi içeren `.env` dosyasını oluşturun:

```bash
nano /home/sorgu/.env
```

Aşağıdaki formatı kullanarak proxy'lerinizi ekleyin:

```env
PROXY_1=socks5://kullanici:sifre@proxy1.com:1080
PROXY_2=socks5://kullanici:sifre@proxy2.com:1080
PROXY_3=socks5://kullanici:sifre@proxy3.com:1080
PROXY_4=socks5://kullanici:sifre@proxy4.com:1080
...
PROXY_500=socks5://kullanici:sifre@proxy500.com:1080
```

**Not:** Eğer proxy'lerinizin kullanıcı adı/şifresi yoksa:
```env
PROXY_1=socks5://host:port
```

Dosyayı kaydedin: `Ctrl+X`, sonra `Y`, sonra `Enter`

### .env Dosyası İçin Güvenlik Ayarları

```bash
# .env dosyasının sadece root tarafından okunabilir olmasını sağlayın
chmod 600 /home/sorgu/.env
```

## Adım 5: Manuel Test (Opsiyonel)

Uygulamayı çalıştırmadan önce test edin:

```bash
cd /home/sorgu

# Proxy'leri test edin (servis başlatmadan)
npm run test-proxies
```

Bu komut tüm proxy'leri test edecek ve en hızlı 300 tanesini gösterecektir.

## Adım 6: Systemd Servisi Oluşturun

### 6.1. Servis Dosyasını Oluşturun

```bash
nano /etc/systemd/system/upbit-monitor.service
```

Aşağıdaki içeriği yapıştırın:

```ini
[Unit]
Description=Upbit API Monitor - High Performance Edition
Documentation=https://github.com/iakin34/sorgu
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=root
Group=root
WorkingDirectory=/home/sorgu

# Ana komut
ExecStart=/usr/bin/node /home/sorgu/index.js

# Yeniden başlatma politikası
Restart=on-failure
RestartSec=10
StartLimitBurst=5
StartLimitInterval=300

# Ortam değişkenleri
Environment=NODE_ENV=production
Environment=TZ=Asia/Seoul

# Loglama
StandardOutput=journal
StandardError=journal
SyslogIdentifier=upbit-monitor

# Güvenlik ayarları
PrivateTmp=true
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
```

Dosyayı kaydedin: `Ctrl+X`, sonra `Y`, sonra `Enter`

### 6.2. Systemd'yi Yeniden Yükleyin

```bash
systemctl daemon-reload
```

### 6.3. Servisi Etkinleştirin (Otomatik Başlatma)

```bash
# Sistem açılışında otomatik başlamayı etkinleştir
systemctl enable upbit-monitor

# Servisi başlat
systemctl start upbit-monitor
```

## Adım 7: Servis Durumunu Kontrol Edin

```bash
# Servis durumunu görüntüle
systemctl status upbit-monitor
```

Başarılı çalışıyorsa şuna benzer çıktı görmelisiniz:

```
● upbit-monitor.service - Upbit API Monitor - High Performance Edition
     Loaded: loaded (/etc/systemd/system/upbit-monitor.service; enabled; preset: enabled)
     Active: active (running) since Thu 2025-10-24 04:00:00 KST; 2min 15s ago
   Main PID: 12345 (node)
      Tasks: 11 (limit: 4654)
     Memory: 45.2M
        CPU: 2.543s
     CGroup: /system.slice/upbit-monitor.service
             └─12345 /usr/bin/node /home/sorgu/index.js
```

## Adım 8: Logları Görüntüleyin

### Canlı Log Takibi

```bash
# Gerçek zamanlı log takibi
journalctl -u upbit-monitor -f
```

### Son Logları Görüntüleme

```bash
# Son 100 satır
journalctl -u upbit-monitor -n 100

# Bugünün logları
journalctl -u upbit-monitor --since today

# Belirli bir tarihten itibaren
journalctl -u upbit-monitor --since "2025-10-24 04:00:00"
```

### JSONL Veri Dosyasını Görüntüleme

```bash
# Son kayıtları görüntüle
tail -f /home/sorgu/upbit_data.jsonl

# Son 10 sorgu
tail -n 10 /home/sorgu/upbit_data.jsonl

# Dosya boyutunu kontrol et
ls -lh /home/sorgu/upbit_data.jsonl
```

## Servis Yönetim Komutları

```bash
# Servisi başlat
systemctl start upbit-monitor

# Servisi durdur
systemctl stop upbit-monitor

# Servisi yeniden başlat
systemctl restart upbit-monitor

# Servis durumunu görüntüle
systemctl status upbit-monitor

# Otomatik başlatmayı etkinleştir
systemctl enable upbit-monitor

# Otomatik başlatmayı devre dışı bırak
systemctl disable upbit-monitor

# Servis dosyasını değiştirdikten sonra reload
systemctl daemon-reload
systemctl restart upbit-monitor
```

## Zaman Senkronizasyonu (Önemli!)

Upbit API sorguları tam zamanında (xx:00, xx:04, xx:08, vb.) yapıldığı için sunucunuzun saatinin doğru olması kritiktir.

### NTP Kurulumu ve Doğrulama

```bash
# Systemd-timesyncd durumunu kontrol edin
timedatectl status

# Zaman dilimini KST'ye ayarlayın
timedatectl set-timezone Asia/Seoul

# NTP senkronizasyonunu etkinleştirin
timedatectl set-ntp true

# Durumu tekrar kontrol edin
timedatectl status
```

Çıktı şöyle görünmelidir:

```
               Local time: Thu 2025-10-24 04:00:00 KST
           Universal time: Wed 2025-10-23 19:00:00 UTC
                 RTC time: Wed 2025-10-23 19:00:00
                Time zone: Asia/Seoul (KST, +0900)
System clock synchronized: yes
              NTP service: active
          RTC in local TZ: no
```

## Troubleshooting (Sorun Giderme)

### Sorun 1: Servis başlamıyor

```bash
# Detaylı hata mesajlarını görün
journalctl -xe -u upbit-monitor

# Manuel olarak çalıştırıp hatayı görün
cd /home/sorgu
node index.js
```

### Sorun 2: "No proxies found" hatası

```bash
# .env dosyasının varlığını kontrol edin
ls -la /home/sorgu/.env

# .env dosyasının içeriğini kontrol edin (ilk birkaç satır)
head -n 5 /home/sorgu/.env

# Dosya izinlerini kontrol edin
chmod 600 /home/sorgu/.env
```

### Sorun 3: Proxy'ler başarısız oluyor

```bash
# Proxy test loglarını inceleyin
journalctl -u upbit-monitor | grep -i "proxy\|test"

# Manuel olarak bir proxy testi yapın
curl --socks5 kullanici:sifre@proxy1.com:1080 https://api-manager.upbit.com/api/v1/announcements?os=web&page=1&per_page=20&category=all
```

### Sorun 4: Bellek veya CPU kullanımı yüksek

```bash
# Servisin kaynak kullanımını izleyin
systemctl status upbit-monitor

# Detaylı sistem kaynak kullanımı
top -p $(pgrep -f "node.*upbit-monitor")
```

### Sorun 5: Servis çalışıyor ama veri kaydetmiyor

```bash
# Çalışma dizinini kontrol edin
ls -la /home/sorgu/

# Yazma izinlerini kontrol edin
touch /home/sorgu/test.txt && rm /home/sorgu/test.txt

# Logları kontrol edin
journalctl -u upbit-monitor -n 50
```

## Log Rotasyonu (Opsiyonel)

Systemd journal logları otomatik olarak yönetilir, ancak JSONL dosyası için log rotation yapabilirsiniz:

```bash
# Logrotate yapılandırması oluşturun
nano /etc/logrotate.d/upbit-monitor
```

İçerik:

```
/home/sorgu/upbit_data.jsonl {
    daily
    rotate 30
    compress
    delaycompress
    notifempty
    missingok
    copytruncate
}
```

## Performans İzleme

### Gerçek Zamanlı İstatistikler

```bash
# Her 2 saniyede bir durum güncelleme
watch -n 2 'systemctl status upbit-monitor'

# Sürekli log takibi + filtreleme
journalctl -u upbit-monitor -f | grep -E "Response|proxy|Error"
```

### Veri Analizi

```bash
# Toplam kayıt sayısı
wc -l /home/sorgu/upbit_data.jsonl

# Başarılı sorgu sayısı
grep '"success":true' /home/sorgu/upbit_data.jsonl | wc -l

# Başarısız sorgu sayısı
grep '"success":false' /home/sorgu/upbit_data.jsonl | wc -l

# Ortalama yanıt süresi (jq gerektirir)
cat /home/sorgu/upbit_data.jsonl | jq -r '.response_time_ms' | awk '{sum+=$1; count++} END {print "Ortalama:", sum/count, "ms"}'
```

### jq Kurulumu (JSON analizi için)

```bash
apt install -y jq

# Kullanım örnekleri
# Son 5 kayıttaki yanıt sürelerini göster
tail -n 5 /home/sorgu/upbit_data.jsonl | jq '.response_time_ms'

# En hızlı proxy'yi bul
cat /home/sorgu/upbit_data.jsonl | jq -s 'sort_by(.response_time_ms) | .[0]'

# Proxy başına başarı oranı
cat /home/sorgu/upbit_data.jsonl | jq -r '.proxy_name' | sort | uniq -c
```

## Yedekleme Stratejisi

### JSONL Dosyalarını Yedekleme

```bash
# Manuel yedek oluşturma
cp /home/sorgu/upbit_data.jsonl /home/sorgu/backups/upbit_data_$(date +%Y%m%d_%H%M%S).jsonl

# Otomatik günlük yedek (cron ile)
crontab -e
```

Cron satırı ekleyin:

```
# Her gün saat 00:00'da yedek al
0 0 * * * cp /home/sorgu/upbit_data.jsonl /home/sorgu/backups/upbit_data_$(date +\%Y\%m\%d).jsonl && gzip /home/sorgu/backups/upbit_data_$(date +\%Y\%m\%d).jsonl
```

## Güncelleme

Uygulama kodunu GitHub'dan güncellemek için:

```bash
# Servisi durdurun
systemctl stop upbit-monitor

# Proje dizinine gidin
cd /home/sorgu

# GitHub'dan son değişiklikleri çekin
git pull origin main

# Eğer package.json değiştiyse, bağımlılıkları güncelleyin
npm install

# Servisi yeniden başlatın
systemctl start upbit-monitor

# Durumu kontrol edin
systemctl status upbit-monitor
```

## Kaldırma

Servisi tamamen kaldırmak için:

```bash
# Servisi durdur ve devre dışı bırak
systemctl stop upbit-monitor
systemctl disable upbit-monitor

# Servis dosyasını sil
rm /etc/systemd/system/upbit-monitor.service

# Systemd'yi reload et
systemctl daemon-reload

# Uygulama dosyalarını sil (DİKKATLİ OLUN! Tüm veriler silinecek!)
rm -rf /home/sorgu

# Node.js ve Git'i kaldırmak isterseniz (opsiyonel)
apt remove nodejs npm git
```

## Güvenlik Önerileri

1. **Firewall Ayarları**: Sunucunuzda sadece gerekli portları açın
   ```bash
   ufw status
   ```

2. **.env Dosyası Güvenliği**: .env dosyasının izinlerinin 600 olduğundan emin olun
   ```bash
   chmod 600 /home/sorgu/.env
   ```

3. **Düzenli Güncellemeler**: Sistem ve Node.js paketlerini güncel tutun
   ```bash
   apt update && apt upgrade -y
   npm update
   ```

4. **Log İzleme**: Düzenli olarak logları kontrol edin
   ```bash
   journalctl -u upbit-monitor --since today
   ```

## Destek ve Yardım

Sorun yaşıyorsanız:

1. Servisi durdurun: `systemctl stop upbit-monitor`
2. Manuel olarak çalıştırın: `cd /home/sorgu && node index.js`
3. Hata mesajlarını not edin
4. Logları kontrol edin: `journalctl -xe -u upbit-monitor`

GitHub Repository: https://github.com/iakin34/sorgu

---

## Hızlı Başvuru Komutları

```bash
# Servis Yönetimi
systemctl start upbit-monitor      # Başlat
systemctl stop upbit-monitor       # Durdur
systemctl restart upbit-monitor    # Yeniden başlat
systemctl status upbit-monitor     # Durum

# Log Görüntüleme
journalctl -u upbit-monitor -f     # Canlı log
tail -f upbit_data.jsonl           # Veri dosyası

# Durum Kontrolü
systemctl is-active upbit-monitor  # Çalışıyor mu?
systemctl is-enabled upbit-monitor # Otomatik başlatma aktif mi?
```

Başarılar! 🚀
