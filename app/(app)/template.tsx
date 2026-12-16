/** Chaque changement de page entre en fondu, pour que la navigation se voie (coupé si mouvement réduit). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="pl-page-enter">{children}</div>;
}
