/**
 * Template aplikasi mobile `/m`: isi tab masuk dengan fade + naik 8px
 * (token DS `animate-page-in`) setiap berpindah rute; header dan tab bawah di layout tetap diam.
 */
export default function MobileTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-page-in">{children}</div>;
}
