import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { format, type Summary } from './data'

export function Scenarios({ data }: { data: Summary }) {
  const [choice,setChoice] = useState(0)
  const [weight,setWeight] = useState('2')
  const row = data.lambda.find(item => item.lam === weight)!
  const options = [
    { name:'Pemilihan rute', title:'Rute sadar risiko', description:'Semakin besar bobot bahaya (λ), semakin besar pengaruh bahaya jalan pada pilihan rute.',
      change:row.dr_pct, metric:'indeks paparan perjalanan',
      note:weight === '0' ? 'Rute tercepat menjadi acuan perbandingan.' : 'Rata-rata waktu tempuh bertambah ' + format(row.dt_s,1) + ' detik (' + format(row.dt_pct,1) + '%) dibandingkan rute tercepat.' },
    { name:'Rekayasa jalan', title:'Kecepatan turun 10 km/jam di zona rawan',
      description:'Penelitian memodelkan penurunan kecepatan melalui rekayasa jalan di ruas zona rawan.',
      change:data.engineering_minus10_fatal_pct, metric:'indeks kecelakaan fatal',
      note:'Pada skenario ini indeks cedera juga diperkirakan turun ' + format(data.engineering_minus10_injury_pct,1) + '%.' },
    { name:'Kebijakan kerja', title:'Kecepatan rata-rata turun 5%',
      description:'Model mengasumsikan pengaturan tenggat dan jam kerja dapat mengurangi tekanan untuk berkendara cepat.',
      change:data.admin_minus5pct_fatal, metric:'indeks kecelakaan fatal',
      note:'Estimasi ini bergantung pada asumsi bahwa kecepatan rata-rata benar-benar turun 5%.' },
  ]
  const active = options[choice]
  return <>
    <div className="tabs">{options.map((item,i) => <button key={item.name} aria-pressed={choice === i}
      onClick={() => setChoice(i)}>{item.name}</button>)}</div>
    <section className="panel scenario">
      <div>
        <h2>{active.title}</h2><p>{active.description}</p>
        {choice === 0 && <>
          <label>Bobot bahaya (λ)
            <select value={weight} onChange={event => setWeight(event.target.value)}>
              {data.lambda.map(item => <option key={item.lam} value={item.lam}>{item.lam.replace('.',',')}{item.lam === '2' ? ' · SAFERA' : item.lam === '0' ? ' · Tercepat' : ''}</option>)}
            </select>
          </label>
          <a className="link" href="/uji-rute">Coba satu perjalanan <ArrowRight size={16} /></a>
        </>}
      </div>
      <div className="chart">
        <h2>Perubahan {active.metric}</h2>
        <strong>{active.change ? 'Turun ' + format(active.change,1) + '%' : 'Tetap'}</strong>
        {[100,100-active.change].map((num,i) => <div key={i}>
          <div className="row"><span>{i ? 'Setelah simulasi' : 'Kondisi awal'}</span><b>{format(num,1)}</b></div>
          <div className="track"><div style={{width:num+'%'}} /></div>
        </div>)}
        <small>Nilai awal disetarakan dengan 100 untuk memudahkan perbandingan.</small>
        <p>{active.note}</p>
      </div>
    </section>
    <section className="panel explanation">
      <h2>{choice === 0 ? 'Mengapa paper menyebut 7,7–14%?' : 'Cara membaca hasil simulasi'}</h2>
      <p>{choice === 0 ? 'Pada λ = 2, simulasi lalu lintas lancar menghasilkan penurunan paparan 14%. Dengan tundaan persimpangan, penurunannya 8,8%. Saat biaya rute di jalan permukiman dinaikkan 30% untuk membatasi pengalihan lalu lintas, penurunannya 7,7%. Grafik memakai skenario lalu lintas lancar.' :
        'Angka menunjukkan perkiraan perubahan indeks berdasarkan hubungan kecepatan dan keparahan cedera dalam Power Model Nilsson. Dampak pada jumlah kecelakaan aktual perlu diukur saat uji lapangan.'}</p>
      <small>Sumber · SAFERA, subbab 4.6 dan Lampiran {choice === 0 ? '9' : '10'}</small>
    </section>
  </>
}

const explanations = [
  ['Bagaimana filter wilayah bekerja?', 'Setiap ruas dihitung utuh di wilayah tempat titik tengahnya berada. Garis jalan dapat melewati batas. Peta memakai batas gampong dari Cahya DSN (wilayah_boundaries) untuk memperkirakan lokasi. Perbandingan dari paper memakai pengelompokan asli penelitian sehingga angkanya bisa berbeda.',
   'Data mencakup 90 gampong di Banda Aceh dan 67 gampong di sebagian Aceh Besar. Sebanyak 49 ruas tanpa kecocokan tunggal hanya muncul pada Semua wilayah. Status zona rawan mengikuti hasil penelitian pada jaringan lengkap.'],
  ['Apa arti bahaya, paparan, dan risiko?', 'Indeks bahaya (H) membandingkan karakteristik ruas pada skala 0–1. Model mempertimbangkan kecepatan, kepadatan simpang, hambatan samping, dan ruas cepat tanpa median. Nilai H sebesar 0,7 menunjukkan skor relatif. Peluang kecelakaan aktual belum diketahui.',
   'Paparan menggambarkan seberapa banyak pengemudi melintasi suatu ruas. Intensitas risiko mengalikan H dengan jumlah perjalanan simulasi. Untuk menghitung skor paparan risiko (km-bahaya), model juga memperhitungkan panjang ruas yang dilalui.'],
  ['Bagaimana membaca warna pada peta?', 'Pada skala kota, peta konsentrasi merangkum skor km-bahaya sepanjang ruas dan memperhalus sebarannya di sekitar jalan. Warna merah menunjukkan konsentrasi relatif tinggi. Visualisasi ini ditambahkan untuk membantu membaca data penelitian.',
   'Saat diperbesar, peta konsentrasi menampilkan garis berdasarkan intensitas risiko. Pilihan Bahaya jalan memakai H, sedangkan Paparan pengemudi memakai total kilometer perjalanan simulasi. Peringkat dihitung dalam wilayah dan kelas jalan yang dipilih.'],
  ['Bagaimana zona rawan ditentukan?', 'Zona rawan (hotspot) berasal dari analisis Getis-Ord Gi* dengan jarak 300 meter, 999 permutasi, z positif, dan p < 0,05. Sebanyak 806 ruas masuk klaster risiko tinggi. Ruas di luar klaster tetap dapat memiliki indeks bahaya tinggi.',
   'Peringkat koridor menggabungkan paparan ruas dengan nama jalan yang sama. Karena itu, suatu koridor dapat memiliki paparan tinggi sekalipun hanya sedikit ruasnya masuk zona rawan.'],
  ['Bagaimana API memilih rute?', 'Dijkstra menghitung biaya tiap sisi dengan rumus waktu × (1 + λ × H). Uji API membandingkan kandidat tercepat (λ = 0) dengan kandidat SAFERA (λ = 2). Paparan satu perjalanan adalah jumlah panjang tiap sisi dalam kilometer dikalikan H.',
   'Alternatif menjadi pilihan bawaan jika rute tercepat melewati zona rawan, paparan alternatif lebih rendah, dan tambahan waktu maksimal 3%. Graf demo memodelkan jalan dua arah.'],
  ['Dari mana data berasal?', 'Studi Banda Aceh memakai jaringan jalan OpenStreetMap dan data Potensi Desa 2024 untuk menyimulasikan 18.000 perjalanan. Angka pada dasbor mewakili model penelitian. Pengukuran GPS dan tindak lanjut laporan memerlukan uji lapangan.',
   'Pada 11 ruas pembanding, korelasi antara paparan model dan jumlah kecelakaan sepeda motor rendah (ρ = 0,07). Gunakan hasil untuk menentukan prioritas pemeriksaan paparan pengemudi.'],
]

export function Method() {
  return <section className="panel methods">
    {explanations.map(([title, first, second],index) =>
      <details key={title} open={index === 1}>
        <summary>{title}</summary><p>{first}</p><p>{second}</p>
          {index === 0 && <a className="link" href="/wilayah-LICENSE.txt">Sumber dan lisensi batas wilayah</a>}
      </details>)}
    <small>Sumber · Paper SAFERA, subbab 3.4–3.8 dan 4.3–4.7, Lampiran 9, 13 dan 16.</small>
  </section>
}
