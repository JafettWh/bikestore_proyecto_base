import React, { useState, useMemo } from "react";
import HeroBanner from "../components/HeroBanner";
import ProductCard from "../components/ProductCard";
import Icon from "../components/Icon";
import Button from "../components/Button";
import "../assets/styles.css";

const PRODUCTS_PER_PAGE = 12;

export const HomePage = ({ products = [], error = "", onAddToCart, onSelectProduct, }) => {
    // Estados para filtros de CU-01
    const [selectedCategory, setSelectedCategory] = useState("Todas");
    const [selectedSection, setSelectedSection] = useState("Todas");
    const [sortOrder, setSortOrder] = useState("default");
    const [searchQuery, setSearchQuery] = useState("");
    const [sectionPages, setSectionPages] = useState({});
    // Filtramos solo productos activos para el público (CU-01 alterno 2.2)
    const activeProducts = useMemo(() => {
        return products.filter((p) => p.status === "Activo");
    }, [products]);
    // División por secciones
    const categories = useMemo(() => [...new Set(activeProducts
        .filter((product) => selectedSection === "Todas" || product.section === selectedSection)
        .map((product) => product.category))].sort(), [activeProducts, selectedSection]);
    const eligibleProducts = useMemo(() => {
        const query = searchQuery.trim().toLocaleLowerCase();
        let list = activeProducts.filter((product) =>
            (selectedSection === "Todas" || product.section === selectedSection) &&
            (selectedCategory === "Todas" || product.category === selectedCategory) &&
            (!query || [product.name, product.category, product.description]
                .some((value) => String(value || "").toLocaleLowerCase().includes(query))));
        if (sortOrder === "asc") {
            list = [...list].sort((a, b) => Number(a.price) - Number(b.price));
        }
        else if (sortOrder === "desc") {
            list = [...list].sort((a, b) => Number(b.price) - Number(a.price));
        }
        return list;
    }, [activeProducts, selectedCategory, selectedSection, searchQuery, sortOrder]);
    const getSectionProducts = (section) => {
        const allProducts = eligibleProducts.filter((product) => product.section === section);
        const pageCount = Math.ceil(allProducts.length / PRODUCTS_PER_PAGE);
        const page = Math.min(sectionPages[section] || 1, Math.max(pageCount, 1));
        return {
            allProducts,
            page,
            pageCount,
            visibleProducts: allProducts.slice((page - 1) * PRODUCTS_PER_PAGE, page * PRODUCTS_PER_PAGE),
        };
    };
    const bikePagination = getSectionProducts("Bicicletas");
    const gearPagination = getSectionProducts("Componentes");
    const accessoryPagination = getSectionProducts("Accesorios");
    const bikeProducts = bikePagination.visibleProducts;
    const gearProducts = gearPagination.visibleProducts;
    const accessoryProducts = accessoryPagination.visibleProducts;
    const hasProducts = eligibleProducts.length > 0;
    const hasActiveProducts = activeProducts.length > 0;
    const resetPages = () => setSectionPages({});
    const renderPagination = (section, pagination) => pagination.allProducts.length > PRODUCTS_PER_PAGE && (
        <>
          <div className="catalog-pagination-summary" aria-live="polite">
            Mostrando {(pagination.page - 1) * PRODUCTS_PER_PAGE + 1}-
            {Math.min(pagination.page * PRODUCTS_PER_PAGE, pagination.allProducts.length)} de {pagination.allProducts.length} productos ·
            {" "}Página {pagination.page} de {pagination.pageCount}
          </div>
          <nav className="catalog-pagination" aria-label={`Paginación de ${section}`}>
            <button type="button" onClick={() => setSectionPages((pages) => ({
              ...pages,
              [section]: Math.max(1, pagination.page - 1),
            }))} disabled={pagination.page === 1}>
              Anterior
            </button>
            <button type="button" onClick={() => setSectionPages((pages) => ({
              ...pages,
              [section]: Math.min(pagination.pageCount, pagination.page + 1),
            }))} disabled={pagination.page === pagination.pageCount}>
              Siguiente
            </button>
          </nav>
        </>
    );
    return (<main className="home-main-1">
      {/* Hero Principal */}
      <HeroBanner onExploreCatalog={() => {
            document.getElementById("bicicletas")?.scrollIntoView({ behavior: "smooth" });
        }}/>
      {error && <div className="catalog-error" role="alert">{error}</div>}

      {/* Franja de Beneficios y Garantías */}
      <div className="home-div-1">
        <div className="home-div-2">
          <span className="home-span-1">
            <Icon name="shield" size={26}/>
          </span>
          <div className="home-div-3">
            <b className="home-b-1">
              Compra 100% Protegida
            </b>
            <span className="home-span-2">
              Garantía oficial directa y factura legal Dian
            </span>
          </div>
        </div>

        <div className="home-div-2">
          <span className="home-span-1">
            <Icon name="cart" size={26}/>
          </span>
          <div className="home-div-3">
            <b className="home-b-1">
              Envío Nacional Sin Costo
            </b>
            <span className="home-span-2">
              Gratis en órdenes mayores a $300.000 COP
            </span>
          </div>
        </div>

        <div className="home-div-4">
          <span className="home-span-1">
            <Icon name="sparkles" size={26}/>
          </span>
          <div className="home-div-3">
            <b className="home-b-1">
              Productos 100% Originales
            </b>
            <span className="home-span-2">
              Marcas premium con respaldo oficial
            </span>
          </div>
        </div>
      </div>

      {/* Filtros compartidos del catálogo (CU-01) */}
      <section id="bicicletas" className="home-section-1">
        <div className="home-div-5">
          <div>
            <span className="home-span-3">
              Catálogo BikeStore
            </span>
            <h2 className="home-h2-1">Catálogo de Productos</h2>
            <p className="home-p-1">
              Filtra por sección o categoría y ordena los productos por precio.
            </p>
          </div>

          <div className="home-div-6">
            <input type="search" value={searchQuery} onChange={(event) => {
              setSearchQuery(event.target.value);
              resetPages();
            }} className="home-input-1" placeholder="Buscar productos..." aria-label="Buscar productos"/>
            <select value={selectedSection} onChange={(event) => {
              setSelectedSection(event.target.value);
              setSelectedCategory("Todas");
              resetPages();
            }} className="home-select-1" aria-label="Filtrar por sección">
              <option value="Todas">Todas las secciones</option>
              <option value="Bicicletas">Bicicletas</option>
              <option value="Componentes">Componentes</option>
              <option value="Accesorios">Accesorios</option>
            </select>
            <select value={selectedCategory} onChange={(event) => {
              setSelectedCategory(event.target.value);
              resetPages();
            }} className="home-select-1" aria-label="Filtrar por categoría">
              <option value="Todas">Todas las categorías</option>
              {categories.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
            <select value={sortOrder} onChange={(e) => {
              setSortOrder(e.target.value);
              resetPages();
            }} className="home-select-1" aria-label="Ordenar productos">
              <option value="default">Ordenar por: Relevancia</option>
              <option value="asc">Precio: Menor a Mayor</option>
              <option value="desc">Precio: Mayor a Menor</option>
            </select>
          </div>
        </div>

        {!hasProducts && <div className="home-div-8">
          <Icon name="bike" size={40} className="home-icon-1"/>
          <h3 className="home-h3-1">{!hasActiveProducts || error
            ? "No hay productos disponibles por el momento"
            : "No se encontraron productos"}</h3>
          <Button variant="outline" size="sm" className="home-button-4" onClick={() => {
            setSelectedSection("Todas");
            setSelectedCategory("Todas");
            setSortOrder("default");
            setSearchQuery("");
            resetPages();
          }}>Restablecer Filtros</Button>
        </div>}
        {bikeProducts.length > 0 && <div className="home-div-9">
          {bikeProducts.map((product) => <ProductCard key={product.id} product={product} onAddToCart={onAddToCart} onViewDetail={onSelectProduct}/>)}
        </div>}
        {renderPagination("Bicicletas", bikePagination)}
      </section>

      {/* SECCIÓN 2: COMPONENTES */}
      {gearProducts.length > 0 && <section id="componentes" className="home-section-2">
        <div className="home-div-10">
          <div>
            <span className="home-span-3">
              Precisión Mecánica
            </span>
            <h2 className="home-h2-1">
              Componentes & Transmisión
            </h2>
            <p className="home-p-1">
              Ruedas de carbono, bielas con potenciómetro y grupos electrónicos.
            </p>
          </div>
        </div>

        <div className="home-div-9">
          {gearProducts.map((product) => (<ProductCard key={product.id} product={product} onAddToCart={onAddToCart} onViewDetail={onSelectProduct}/>))}
        </div>
        {renderPagination("Componentes", gearPagination)}
      </section>}

      {/* SECCIÓN 3: ACCESORIOS */}
      {accessoryProducts.length > 0 && <section id="accesorios" className="home-section-3">
        <div className="home-div-10">
          <div>
            <span className="home-span-3">
              Equipamiento & Seguridad
            </span>
            <h2 className="home-h2-1">
              Accesorios & Tecnología
            </h2>
            <p className="home-p-1">
              Cascos MIPS, ciclocomputadores GPS con carga solar y luces inteligentes.
            </p>
          </div>
        </div>

        <div className="home-div-9">
          {accessoryProducts.map((product) => (<ProductCard key={product.id} product={product} onAddToCart={onAddToCart} onViewDetail={onSelectProduct}/>))}
        </div>
        {renderPagination("Accesorios", accessoryPagination)}
      </section>}
    </main>);
};
export default HomePage;
