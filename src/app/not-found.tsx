import Link from "next/navigation";

export default function NotFound() {
  return (
    <div className="py-24 text-center space-y-4 font-mono select-none">
      <div className="text-xs font-bold text-[#7C3AED] uppercase tracking-widest">
        404 // ROUTE NOT FOUND
      </div>
      <h1 className="text-2xl sm:text-3xl font-bold text-[#F5F5F5]">
        Recurso Não Encontrado
      </h1>
      <p className="text-xs text-[#8A8A8A] font-sans max-w-sm mx-auto">
        A rota solicitada não existe ou foi movida no sistema operacional pessoal.
      </p>
      <div className="pt-2">
        <a
          href="/dashboard"
          className="inline-block px-4 py-2 rounded-lg bg-[#111111] hover:bg-[#161616] text-[#F5F5F5] text-xs font-bold border border-[#1C1C1C]"
        >
          [ RETORNAR AO DASHBOARD ]
        </a>
      </div>
    </div>
  );
}
