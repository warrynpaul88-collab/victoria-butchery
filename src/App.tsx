import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AboutSection } from './components/AboutSection';
import { AdminDashboard } from './components/AdminDashboard';
import { BackToTopButton } from './components/BackToTopButton';
import { BrandedLoader } from './components/BrandedLoader';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { ClientOrderPanel } from './components/ClientOrderPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FaqSection } from './components/FaqSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { LiveChatWidget } from './components/LiveChatWidget';
import { MobileStorefrontBottomBar } from './components/MobileStorefrontBottomBar';
import { OrderCategoryPanel } from './components/OrderCategoryPanel';
import { OrderSlipModal } from './components/OrderSlipModal';
import { ProductsPage } from './components/ProductsPage';
import { ProductsTeaser } from './components/ProductsTeaser';
import { ScrollProgressBar } from './components/ScrollProgressBar';
import { TickerStrip } from './components/TickerStrip';
import { Toast } from './components/Toast';
import { WhoWeServeAndProcess } from './components/WhoWeServeAndProcess';
import { useTheme } from './contexts/ThemeContext';
import { formatKg, getVisibleProducts } from './lib/butcheryLogic';
import { syncRouteSeoMetadata } from './lib/siteConfig';
import { useButcheryStore } from './store/useButcheryStore';
import type { CheckoutFormInput, ClientType, MeatCategory, Order, Product } from './types';

function getRouteFromPath(): 'store' | 'products' | 'admin' {
  const path = window.location.pathname;
  if (path.startsWith('/admin')) return 'admin';
  if (path.startsWith('/products')) return 'products';
  return 'store';
}

export function App() {
  const [route, setRoute] = useState<'store' | 'products' | 'admin'>(getRouteFromPath);

  const {
    products,
    orders,
    orderCounts,
    hasMoreOrders,
    loadingMoreOrders,
    newlyAddedOrdersEvent,
    modifiedOrdersEvent,
    customers,
    customersLoading,
    hasMoreCustomers,
    loadingMoreCustomers,
    adminSettings,
    cart,
    firebaseUser,
    authReady,
    isFirebaseAdmin,
    adminCheckLoading,
    ordersLiveConnected,
    isBrowserOnline,
    ordersLoading,
    ordersError,
    productsLoading,
    productsError,
    setActiveOrderFilters,
    loadMoreOrders,
    fetchOrdersByDateRange,
    fetchOrdersForCsvExport,
    loadMoreCustomers,
    fetchCustomerOrders,
    saveAdminSettings,
    addToCart,
    updateCartItemWeight,
    removeFromCart,
    placeOrder,
    submitClientInquiryOrder,
    updateOrderStatus,
    updateOrderDetails,
    loadOrderInternalNotes,
    saveOrderInternalNotes,
    syncCatalogToCloud,
    addProduct,
    updateProduct,
    deleteProduct,
    updateProductAvailability,
    updateProductVisibility,
    resetAllProductsAvailability,
  } = useButcheryStore(route);

  const [orderPanelCategory, setOrderPanelCategory] = useState<MeatCategory | null>(null);
  const [clientOrderType, setClientOrderType] = useState<ClientType | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [activeSlipOrder, setActiveSlipOrder] = useState<Order | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const visibleProducts = useMemo(() => getVisibleProducts(products), [products]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3800);
  }, []);

  const { setThemeScope } = useTheme();

  useEffect(() => {
    syncRouteSeoMetadata(route);
    setThemeScope(route === 'admin' ? 'admin' : 'public');
  }, [route, setThemeScope]);

  useEffect(() => {
    const onPopState = () => setRoute(getRouteFromPath());
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const navigate = useCallback((nextRoute: 'store' | 'products' | 'admin', sectionId?: string) => {
    const targetPath = nextRoute === 'admin' ? '/admin' : nextRoute === 'products' ? '/products' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(nextRoute);

    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const behavior: ScrollBehavior = prefersReduced ? 'auto' : 'smooth';

    if (nextRoute !== 'store') {
      window.scrollTo({ top: 0, behavior });
      return;
    }

    window.setTimeout(() => {
      if (!sectionId || sectionId === 'top') {
        window.scrollTo({ top: 0, behavior });
      } else {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior, block: 'start' });
      }
    }, 30);
  }, []);

  const handleAddToCart = useCallback(
    (product: Product, weightKg: number, prepNotes: string) => {
      addToCart(product, weightKg, prepNotes);
      showToast(`Added ${formatKg(weightKg)} of ${product.name} to your cart.`);
    },
    [addToCart, showToast]
  );

  const handleCheckoutSubmit = useCallback(
    async (form: CheckoutFormInput) => {
      const createdOrder = await placeOrder(form);
      setCartOpen(false);
      setActiveSlipOrder(createdOrder);
      showToast(`Order ${createdOrder.orderNumber} logged. Your Digital Order Slip is ready.`);
    },
    [placeOrder, showToast]
  );

  if (route === 'admin') {
    return (
      <ErrorBoundary>
        <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-x-clip transition-colors duration-200">
          <BrandedLoader />
          <ScrollProgressBar />
          <AdminDashboard
            products={products}
            orders={orders}
            orderCounts={orderCounts}
            hasMoreOrders={hasMoreOrders}
            loadingMoreOrders={loadingMoreOrders}
            newlyAddedOrdersEvent={newlyAddedOrdersEvent}
            modifiedOrdersEvent={modifiedOrdersEvent}
            customers={customers}
            customersLoading={customersLoading}
            hasMoreCustomers={hasMoreCustomers}
            loadingMoreCustomers={loadingMoreCustomers}
            adminSettings={adminSettings}
            firebaseUser={firebaseUser}
            authReady={authReady}
            isFirebaseAdmin={isFirebaseAdmin}
            adminCheckLoading={adminCheckLoading}
            ordersLiveConnected={ordersLiveConnected}
            isBrowserOnline={isBrowserOnline}
            ordersLoading={ordersLoading}
            ordersError={ordersError}
            productsLoading={productsLoading}
            productsError={productsError}
            onOrdersFiltersChange={setActiveOrderFilters}
            onLoadMoreOrders={loadMoreOrders}
            onFetchOrdersByDateRange={fetchOrdersByDateRange}
            onFetchOrdersForCsvExport={fetchOrdersForCsvExport}
            onLoadMoreCustomers={loadMoreCustomers}
            onFetchCustomerOrders={fetchCustomerOrders}
            onSaveAdminSettings={saveAdminSettings}
            onUpdateOrderStatus={updateOrderStatus}
            onUpdateOrderDetails={updateOrderDetails}
            onLoadInternalNotes={loadOrderInternalNotes}
            onSaveInternalNotes={saveOrderInternalNotes}
            onViewOrderSlip={(order) => setActiveSlipOrder(order)}
            onSyncCatalogToCloud={syncCatalogToCloud}
            onBackToStore={() => navigate('store', 'top')}
            onNotify={showToast}
            onAddProduct={addProduct}
            onUpdateProduct={updateProduct}
            onDeleteProduct={deleteProduct}
            onUpdateProductAvailability={updateProductAvailability}
            onUpdateProductVisibility={updateProductVisibility}
            onResetAllAvailability={resetAllProductsAvailability}
          />

          <OrderSlipModal
            order={activeSlipOrder}
            onClose={() => setActiveSlipOrder(null)}
          />

          <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
        </div>
      </ErrorBoundary>
    );
  }

  if (route === 'products') {
    return (
      <ErrorBoundary>
        <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-x-clip transition-colors duration-200">
          <BrandedLoader />
          <ScrollProgressBar />
          <Header
            currentRoute="products"
            cartCount={cart.length}
            onNavigate={navigate}
            onOpenCart={() => setCartOpen(true)}
          />

          <main className="flex-1 pb-16 sm:pb-0">
            <ProductsPage
              products={visibleProducts}
              productsLoading={productsLoading}
              cartCount={cart.length}
              onOpenOrderPanel={(category) => setOrderPanelCategory(category)}
              onOpenCart={() => setCartOpen(true)}
              onNavigate={navigate}
            />
            <FaqSection />
          </main>

          <Footer onNavigate={navigate} />

          <MobileStorefrontBottomBar onOrderNow={() => navigate('products')} />

          <BackToTopButton />

          <LiveChatWidget />

          <OrderCategoryPanel
            category={orderPanelCategory}
            products={visibleProducts}
            cart={cart}
            onClose={() => setOrderPanelCategory(null)}
            onAddToCart={handleAddToCart}
          />

          <ClientOrderPanel
            clientType={clientOrderType}
            cartCount={cart.length}
            onClose={() => setClientOrderType(null)}
            onOpenCart={() => setCartOpen(true)}
            onSubmitInquiryOrder={submitClientInquiryOrder}
            onNotify={showToast}
          />

          <CartCheckoutDrawer
            isOpen={cartOpen}
            cart={cart}
            products={visibleProducts}
            onClose={() => setCartOpen(false)}
            onUpdateWeight={updateCartItemWeight}
            onRemoveItem={removeFromCart}
            onSubmitOrder={handleCheckoutSubmit}
          />

          <OrderSlipModal
            order={activeSlipOrder}
            onClose={() => setActiveSlipOrder(null)}
          />

          <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-x-clip transition-colors duration-200">
        <BrandedLoader />
        <ScrollProgressBar />
        <Header
          currentRoute="store"
          cartCount={cart.length}
          onNavigate={navigate}
          onOpenCart={() => setCartOpen(true)}
        />

        <main className="flex-1 pb-16 sm:pb-0">
          <HeroSection onOrderNow={() => navigate('products')} />
          <TickerStrip />
          <ProductsTeaser
            onViewAllProducts={() => navigate('products')}
            onOpenOrderPanel={(category) => setOrderPanelCategory(category)}
          />
          <AboutSection />
          <WhoWeServeAndProcess
            onOrderNow={() => navigate('products')}
            onSelectClientType={(type) => setClientOrderType(type)}
          />
          <FaqSection />
        </main>

        <Footer onNavigate={navigate} />

        <MobileStorefrontBottomBar onOrderNow={() => navigate('products')} />

        <BackToTopButton />

        <LiveChatWidget />

        <OrderCategoryPanel
          category={orderPanelCategory}
          products={visibleProducts}
          cart={cart}
          onClose={() => setOrderPanelCategory(null)}
          onAddToCart={handleAddToCart}
        />

        <ClientOrderPanel
          clientType={clientOrderType}
          cartCount={cart.length}
          onClose={() => setClientOrderType(null)}
          onOpenCart={() => setCartOpen(true)}
          onSubmitInquiryOrder={submitClientInquiryOrder}
          onNotify={showToast}
        />

        <CartCheckoutDrawer
          isOpen={cartOpen}
          cart={cart}
          products={visibleProducts}
          onClose={() => setCartOpen(false)}
          onUpdateWeight={updateCartItemWeight}
          onRemoveItem={removeFromCart}
          onSubmitOrder={handleCheckoutSubmit}
        />

        <OrderSlipModal
          order={activeSlipOrder}
          onClose={() => setActiveSlipOrder(null)}
        />

        <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
      </div>
    </ErrorBoundary>
  );
}

export default App;
