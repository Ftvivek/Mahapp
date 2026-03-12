import React, { useState, useEffect, useMemo } from 'react';
import type { ViewState, Party, Product, Invoice, Quotation, BusinessProfile } from './types';
import { INITIAL_PARTIES, INITIAL_PRODUCTS, DEFAULT_PROFILE, Icons } from './constants';
import Dashboard from './components/Dashboard';
import PartiesView from './components/Parties';
import InventoryView from './components/Inventory';
import InvoicesView from './components/Invoices';
import QuotationsView from './components/Quotations';
import InvoiceForm from './components/InvoiceForm';
import QuotationForm from './components/QuotationForm';
import ProfileView from './components/Profile';
import AuthView from './components/Auth';
import { API_URL } from './config';
const App: React.FC = () => {
  // --- AUTH STATE ---
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem('mahapp_auth') === 'true';
  });

  // --- UI STATE ---
  const [view, setView] = useState<ViewState>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [selectedQuotation, setSelectedQuotation] = useState<Quotation | null>(null);
  const [showUnpaidOnly, setShowUnpaidOnly] = useState(false);

  // --- DATA STATE ---
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [parties, setParties] = useState<Party[]>(INITIAL_PARTIES);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>(DEFAULT_PROFILE);

  // --- API FETCHING ---
  useEffect(() => {
    if (isAuthenticated) {
      const fetchData = async () => {
        const token = localStorage.getItem('auth_token');
        const headers = { 'Authorization': `Bearer ${token}` };

        try {
          // 1. Invoices
          const iRes = await fetch('${API_URL}/api/invoices', { headers });
          if (iRes.ok) setInvoices(await iRes.json());

          // 2. Quotations
          const qRes = await fetch('${API_URL}/api/quotations', { headers });
          if (qRes.ok) setQuotations(await qRes.json());

          // 3. Parties
          const pRes = await fetch('${API_URL}/api/parties', { headers });
          if (pRes.ok) setParties(await pRes.json());

          // 4. Inventory
          const invRes = await fetch('${API_URL}/api/inventory', { headers });
          if (invRes.ok) setProducts(await invRes.json());

          // 5. Profile
          const profRes = await fetch('${API_URL}/api/profile', { headers });
          if (profRes.ok) {
            const data = await profRes.json();
            setBusinessProfile({
              ...DEFAULT_PROFILE,
              ...data,
              bankDetails: {
                ...DEFAULT_PROFILE.bankDetails,
                ...(data.bankDetails || {})
              }
            });
          }
        } catch (err) {
          console.error("Data Load Error:", err);
        }
      };
      fetchData();
    }
  }, [isAuthenticated]);

  // --- CALCULATED STATS ---
  const stats = useMemo(() => {
    const invOutstanding = invoices.filter(inv => (inv.balanceDue || 0) > 0).length;
    const perfOutstanding = quotations.filter(q => (q as any).isPerformaInvoice && (q.balanceDue || 0) > 0).length;
    
    return { 
      totalSales: invoices.reduce((acc, inv) => acc + (inv.amount || 0), 0),
      lowStockCount: products.filter(p => p.stock <= (p.minStock || 0)).length,
      pendingInvoices: invOutstanding + perfOutstanding 
    };
  }, [invoices, quotations, products]);

  // --- HANDLERS ---

  const handleConvertQuoteToInvoice = (q: Quotation) => {
    // Map the Quotation data to the Invoice structure
    const convertedInvoice: Partial<Invoice> = {
      partyId: q.partyId,
      partyName: q.partyName,
      items: q.items,
      billedTo: q.billedTo,
      metadata: {
        // Generate a fresh Invoice Number
        invoiceNumber: `MESPL/INV/2025-26/${Math.floor(Date.now() / 1000).toString().slice(-4)}`,
        date: new Date().toISOString().split('T')[0],
        gstin: businessProfile.gstin,
        pan: businessProfile.pan,
        deliveryPayment: "NA",
        workOrderNumber: "NA",
        workOrderDate: "",
        reference: q.quotationNumber, // Put Quote # as reference
        paymentTerm: "As agreed",
        transporter: "NA",
        freight: q.packagingForwarding || 0
      },
      terms: [
        "1) Goods once sold will not be taken back or exchanged.",
        "2) Interest will be charged @ 16% P. A. on overdue unpaid bills."
      ]
    };

    setSelectedInvoice(convertedInvoice as Invoice);
    setView('create-invoice');
  };

  const handleViewOutstanding = () => {
    setShowUnpaidOnly(true);
    setView('invoices');
  };



  const addInvoice = (savedInvoice: Invoice) => {
    setInvoices(prev => {
      const exists = prev.find(inv => inv.id === savedInvoice.id || inv.invoiceNumber === savedInvoice.invoiceNumber);
      if (exists) {
        return prev.map(inv => inv.invoiceNumber === savedInvoice.invoiceNumber ? savedInvoice : inv);
      }
      return [savedInvoice, ...prev];
    });
    setSelectedInvoice(null);
    setView('invoices');
  };

  const addQuotation = (savedQuotation: Quotation) => {
    setQuotations(prev => {
      const exists = prev.find(q => q.id === savedQuotation.id || q.quotationNumber === savedQuotation.quotationNumber);
      if (exists) {
        return prev.map(q => q.quotationNumber === savedQuotation.quotationNumber ? savedQuotation : q);
      }
      return [savedQuotation, ...prev];
    });
    setSelectedQuotation(null);
    setView('quotations');
  };

  const deleteInvoice = async (id: string) => {
    if (!confirm("Are you sure you want to delete this invoice?")) return;
    const token = localStorage.getItem('auth_token');
    try {
      const res = await fetch(`${API_URL}/api/invoices/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setInvoices(prev => prev.filter(inv => inv.id !== id));
    } catch (err) { console.error(err); }
  };

  const deleteQuotation = async (id: string) => {
    if (!confirm("Are you sure you want to delete this quotation?")) return;
    const token = localStorage.getItem('auth_token');
    try {
      const res = await fetch(`${API_URL}/api/quotations/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setQuotations(prev => prev.filter(q => q.id !== id));
    } catch (err) { console.error(err); }
  };

  const handleLogin = () => {
    setIsAuthenticated(true);
    localStorage.setItem('mahapp_auth', 'true');
    setView('dashboard');
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem('mahapp_auth');
    localStorage.removeItem('auth_token');
    setView('login');
  };

  if (!isAuthenticated) return <AuthView onLogin={handleLogin} />;

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Icons.Dashboard },
    { id: 'invoices', label: 'Invoices', icon: Icons.Invoices },
    { id: 'quotations', label: 'Quotations', icon: Icons.Quotations },
    { id: 'parties', label: 'Parties', icon: Icons.Parties },
    { id: 'inventory', label: 'Inventory', icon: Icons.Inventory },
    { id: 'profile', label: 'Profile', icon: Icons.Profile },
  ];

  const SidebarContent = () => (
    <>
      <div className="p-6">
        <h1 className="text-2xl font-black bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent tracking-tighter">
          MahaCon
        </h1>
      </div>
      <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => {
              setView(item.id as ViewState);
              if (item.id === 'invoices') setShowUnpaidOnly(false);
              setSelectedInvoice(null);
              setSelectedQuotation(null);
              setIsMobileMenuOpen(false);
            }}
            className={`w-full flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors ${
              view === item.id || 
              (item.id === 'invoices' && view === 'create-invoice') ||
              (item.id === 'quotations' && view === 'create-quotation')
                ? 'bg-blue-50 text-blue-700' 
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <item.icon />
            <span className="ml-3">{item.label}</span>
          </button>
        ))}
      </nav>
      <div className="p-4 border-t border-gray-100 space-y-2">
        <button 
          onClick={handleLogout}
          className="w-full flex items-center px-4 py-2 text-xs font-bold text-red-500 hover:bg-red-50 rounded-lg transition-colors uppercase tracking-widest"
        >
          <Icons.Trash className="w-4 h-4 mr-2" />
          Logout
        </button>
        <div className="bg-gray-50 rounded-lg p-3 text-[10px] text-gray-400 font-bold uppercase tracking-widest text-center">
          {businessProfile?.companyName ? businessProfile.companyName.split(' ')[0] : 'User'} v3.0.0
        </div>
      </div>
    </>
  );

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900 overflow-hidden">
      <aside className="w-64 bg-white border-r border-gray-200 hidden lg:flex flex-col sticky top-0 h-screen no-print">
        <SidebarContent />
      </aside>

      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-[999] lg:hidden no-print">
          <div className="fixed inset-0 bg-black/50" onClick={() => setIsMobileMenuOpen(false)}></div>
          <aside className="fixed inset-y-0 left-0 w-64 bg-white shadow-xl flex flex-col animate-in slide-in-from-left duration-300">
            <SidebarContent />
          </aside>
        </div>
      )}

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 border-b border-gray-200 bg-white flex items-center justify-between px-4 lg:px-8 sticky top-0 z-10 no-print">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden p-2 hover:bg-gray-100 rounded-lg text-gray-600"
            >
              <Icons.Dashboard className="w-6 h-6" />
            </button>
            <h2 className="text-lg font-bold text-gray-800 capitalize truncate max-w-[150px] sm:max-w-none">
              {view.replace('-', ' ')}
            </h2>
          </div>
          
          <button 
            onClick={() => setView('profile')}
            className="flex items-center space-x-2 p-1.5 lg:p-2 hover:bg-gray-50 rounded-lg transition-colors"
          >
            <div className="w-8 h-8 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center font-bold text-sm">
              {businessProfile?.logo ? (
                <img src={businessProfile.logo} className="w-full h-full rounded-full object-cover" alt="" />
              ) : (
                businessProfile?.companyName?.[0] || 'U'
              )}
            </div>
            <span className="text-sm font-semibold text-gray-700 hidden sm:inline truncate max-w-[100px] lg:max-w-[200px]">
              {businessProfile?.companyName || 'Set up Profile'}
            </span>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 lg:p-8 custom-scrollbar">
          {view === 'dashboard' && (
            <Dashboard 
              stats={stats} 
              invoices={invoices} 
              products={products}
              quotations={quotations}  
              onViewOutstanding={handleViewOutstanding} 
            />
          )}
          
          {view === 'parties' && <PartiesView parties={parties} onUpdate={setParties} />}
          
          {view === 'inventory' && <InventoryView products={products} onUpdate={setProducts} />}
          
          {view === 'invoices' && (
            <InvoicesView 
              invoices={invoices}
              businessProfile={businessProfile}
              onCreateInvoice={() => { setSelectedInvoice(null); setView('create-invoice'); }} 
              onViewInvoice={(inv) => { setSelectedInvoice(inv); setView('create-invoice'); }}
              onDeleteInvoice={deleteInvoice}
              onUpdateInvoices={setInvoices}
              showOnlyOutstanding={showUnpaidOnly}
              onClearFilter={() => setShowUnpaidOnly(false)}
            />
          )}
          
          {view === 'quotations' && (
            <QuotationsView 
              quotations={quotations} 
              onCreate={() => { setSelectedQuotation(null); setView('create-quotation'); }} 
              onView={(q) => { setSelectedQuotation(q); setView('create-quotation'); }}
              onDelete={deleteQuotation}
              onConvertToInvoice={handleConvertQuoteToInvoice}
            />
          )}
          
          {view === 'create-invoice' && (
            <InvoiceForm 
              parties={parties} 
              products={products} 
              businessProfile={businessProfile}
              onSubmit={addInvoice} 
              onCancel={() => setView('invoices')}
              initialInvoice={selectedInvoice}
            />
          )}
          
          {view === 'create-quotation' && (
            <QuotationForm 
              parties={parties} 
              products={products} 
              businessProfile={businessProfile}
              onSubmit={addQuotation} 
              onCancel={() => setView('quotations')}
              initialQuotation={selectedQuotation}
            />
          )}
          
          {view === 'profile' && (
            <ProfileView 
              profile={businessProfile}
              onUpdate={setBusinessProfile}
            />
          )}
        </div>
      </main>
    </div>
  );
};

export default App;