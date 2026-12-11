import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const ROWS: [number, string, number][] = [
  [36, "4", 22.5],
  [37, "5", 23.5],
  [38, "6", 24],
  [39, "6.5", 24.5],
  [40, "7", 25],
  [41, "8", 26],
  [42, "8.5", 26.5],
  [43, "9.5", 27.5],
  [44, "10", 28],
  [45, "11", 29],
  [46, "12", 30],
];

export function SizeGuide() {
  return (
    <Dialog>
      <DialogTrigger className="text-sm underline underline-offset-4 hover:text-accent">
        Guide des tailles
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Guide des tailles</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Mesure ton pied du talon au gros orteil et choisis la longueur la plus proche.
        </p>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left">
              <th className="py-2">EU</th>
              <th>US</th>
              <th>CM</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([eu, us, cm]) => (
              <tr key={eu} className="border-b border-border">
                <td className="py-1.5 font-bold">{eu}</td>
                <td>{us}</td>
                <td>{cm}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DialogContent>
    </Dialog>
  );
}
