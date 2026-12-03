import { Loader } from "@/components/Loader";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Work } from "@/components/Work";
import { Services } from "@/components/Services";
import { About, Process, Proof, Faq, RefreshOnFonts } from "@/components/Sections";
import { BookCta } from "@/components/BookCta";
import { Footer } from "@/components/Footer";
import { SmoothScroll } from "@/components/SmoothScroll";
import { Grain } from "@/components/Grain";
import { Cursor } from "@/components/Cursor";
import { Reveals } from "@/components/Reveals";

export default function Page() {
  return (
    <>
      <a href="#main" className="skip-link t-small">Skip to content</a>
      <SmoothScroll />
      <Loader />
      <Header />
      <main id="main">
        <Hero />
        <Work />
        <Services />
        <About />
        <Process />
        <Proof />
        <Faq />
        <BookCta />
      </main>
      <Footer />
      <Grain />
      <Cursor />
      <Reveals />
      <RefreshOnFonts />
    </>
  );
}
