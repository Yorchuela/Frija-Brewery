// Página "Sobre nosotros". No necesita "use client": no usa hooks ni estado.

const CONTACTO = [
  {
    icono: "✉",
    etiqueta: "Correo",
    valor: "contacto@frija.com", // TODO: correo real
    href: "mailto:contacto@frija.com",
  },
  {
    icono: "☎",
    etiqueta: "Teléfono",
    valor: "+52 664 000 0000", // TODO: teléfono real
    href: "tel:+526640000000",
  },
  {
    icono: "⌖",
    etiqueta: "Ubicación",
    valor: "Tijuana, Baja California", // TODO: dirección real
    href: null,
  },
];

export default function SobreNosotrosPage() {
  return (
    <div className="min-h-screen text-white flex flex-col font-sans">
      <main className="flex-1 p-8 pt-24 max-w-5xl mx-auto w-full">
       {/* ENCABEZADO */}
<section className="text-center mb-14">
  {/* eslint-disable-next-line @next/next/no-img-element */}
  <img
    src="/Images/logo_gral.png"
    alt="Logotipo de Frija"
    className="mx-auto mb-6 h-28 w-auto object-contain sm:h-36"
  />

  <p className="text-xs font-semibold text-[#d9a441] uppercase tracking-widest mb-3">
    Sobre nosotros
  </p>
  <h1 className="text-3xl sm:text-4xl font-bold tracking-tight max-w-3xl mx-auto">
    Detrás de Frija, hay un equipo comprometido con la innovación.
  </h1>
  <p className="text-gray-300 mt-5 max-w-3xl mx-auto leading-relaxed">
    Somos un equipo de desarrollo apasionado por la tecnología y la
    creación de soluciones digitales que faciliten el trabajo de las
    empresas.
  </p>
</section>

        {/* HISTORIA */}
        <section className="bg-[#2a302b] border border-gray-800 rounded-2xl p-6 sm:p-8 mb-6 flex flex-col sm:flex-row gap-5 items-start">
          <div className="shrink-0 w-12 h-12 rounded-xl bg-[#d9a441] flex items-center justify-center text-[#120f0d] text-2xl">
            ❄
          </div>
          <p className="text-gray-200 leading-relaxed">
            Frija nace como un proyecto enfocado en optimizar la gestión de una
            distribuidora de cerveza, integrando herramientas que permiten
            administrar sucursales, productos, inventarios, ventas y envíos
            desde una sola plataforma.
          </p>
        </section>

        {/* MISIÓN Y VISIÓN */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <article className="bg-[#2a302b] border border-gray-800 rounded-2xl p-6 sm:p-8 transition-colors hover:border-[#d9a441]/60">
            <div className="w-10 h-10 rounded-lg bg-[#d9a441]/15 text-[#d9a441] flex items-center justify-center text-xl mb-4">
              ◎
            </div>
            <h2 className="text-xl font-semibold mb-3">Nuestra misión</h2>
            <p className="text-sm text-gray-300 leading-relaxed">
              Desarrollar una plataforma intuitiva, eficiente y funcional que
              simplifique los procesos de distribución, facilite la toma de
              decisiones y permita mantener un mejor control de las
              operaciones.
            </p>
          </article>

          <article className="bg-[#2a302b] border border-gray-800 rounded-2xl p-6 sm:p-8 transition-colors hover:border-[#d9a441]/60">
            <div className="w-10 h-10 rounded-lg bg-[#d9a441]/15 text-[#d9a441] flex items-center justify-center text-xl mb-4">
              ◉
            </div>
            <h2 className="text-xl font-semibold mb-3">Nuestra visión</h2>
            <p className="text-sm text-gray-300 leading-relaxed">
              Crear soluciones tecnológicas que impulsen la transformación
              digital de los negocios, haciendo que la gestión diaria sea más
              organizada, accesible y eficiente.
            </p>
          </article>
        </section>

        {/* EQUIPO */}
        <section className="bg-[#202521] border border-gray-800 rounded-2xl p-6 sm:p-8 mb-14">
          <h2 className="text-xl font-semibold mb-3">Nuestro equipo</h2>
          <p className="text-sm text-gray-300 leading-relaxed">
            Somos un equipo multidisciplinario que combina creatividad, diseño
            y desarrollo de software. Cada integrante aporta sus conocimientos
            y habilidades para construir una herramienta que responda a las
            necesidades reales del negocio.
          </p>
          <p className="text-sm text-gray-300 leading-relaxed mt-4">
            Frija es el resultado de nuestro trabajo en equipo, dedicación y
            compromiso con la tecnología.
          </p>
        </section>

        {/* CONTACTO */}
        <section aria-labelledby="contacto" className="mb-14">
          <div className="text-center mb-6">
            <p className="text-xs font-semibold text-[#d9a441] uppercase tracking-widest mb-2">
              Contacto
            </p>
            <h2 id="contacto" className="text-2xl font-bold tracking-tight">
              Hablemos
            </h2>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {CONTACTO.map((c) => {
              const contenido = (
                <>
                  <span className="w-11 h-11 rounded-xl bg-[#d9a441]/15 text-[#d9a441] flex items-center justify-center text-xl">
                    {c.icono}
                  </span>
                  <span className="text-xs uppercase tracking-wide text-gray-400">
                    {c.etiqueta}
                  </span>
                  <span className="text-sm text-gray-100 break-words">
                    {c.valor}
                  </span>
                </>
              );

              const clases =
                "bg-[#2a302b] border border-gray-800 rounded-xl p-5 flex flex-col items-center text-center gap-2";

              return (
                <li key={c.etiqueta}>
                  {c.href ? (
                    <a
                      href={c.href}
                      className={`${clases} h-full transition-colors hover:border-[#d9a441] hover:bg-[#2f362f]`}
                    >
                      {contenido}
                    </a>
                  ) : (
                    <div className={`${clases} h-full`}>{contenido}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        {/* LEMA */}
        <footer className="text-center border-t border-white/10 pt-8">
          <p className="text-lg font-medium text-[#d9a441] italic">
            Tecnología que conecta, organiza y facilita.
          </p>
        </footer>
      </main>
    </div>
  );
}
