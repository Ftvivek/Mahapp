import React, { useState, useMemo } from 'react';
import type { Invoice, BusinessProfile } from '../types';
import { Icons } from '../constants';
import { API_URL } from '../config';

interface InvoicesViewProps {
  invoices: Invoice[];
  businessProfile: BusinessProfile;
  onCreateInvoice: () => void;
  onViewInvoice: (invoice: Invoice) => void;
  onDeleteInvoice: (id: string) => void;
  onUpdateInvoices: React.Dispatch<React.SetStateAction<Invoice[]>>;
  showOnlyOutstanding?: boolean;
  onClearFilter?: () => void;
}

const InvoicesView: React.FC<InvoicesViewProps> = ({ 
  invoices, 
  businessProfile,
  onCreateInvoice, 
  onViewInvoice, 
  onDeleteInvoice,
  onUpdateInvoices,
  showOnlyOutstanding,
  onClearFilter
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // --- SHARED CONFIG MODAL STATE ---
  const [configItem, setConfigItem] = useState<{
    id: string;
    total: number;
    paid: number;
    due: string;
    number: string;
  } | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  // --- FILTERED DATA LOGIC ---
  const filteredInvoices = useMemo(() => {
    return invoices.filter(inv => {
      if (showOnlyOutstanding && (inv.balanceDue || 0) <= 0) return false;
      const searchLower = searchTerm.toLowerCase();
      return (
        inv.invoiceNumber.toLowerCase().includes(searchLower) ||
        inv.partyName.toLowerCase().includes(searchLower)
      );
    });
  }, [invoices, searchTerm, showOnlyOutstanding]);

  // --- WHATSAPP SHARING LOGIC ---
  const handleShareWhatsApp = (item: Invoice) => {
    const docNumber = item.invoiceNumber;
    const amount = item.amount || 0;
    const pdfLink = item.pdfUrl;
    
    const contactInfo = item.billedTo as any;
    const rawPhone = contactInfo?.contactNumber || "";
    const phone = rawPhone.replace(/[^0-9]/g, '');

    if (!phone) {
      alert("No contact number found for this customer profile.");
      return;
    }
    if (!pdfLink) {
      alert("PDF link not found. Please regenerate the document first.");
      return;
    }

    const message = `*Document from ${businessProfile.companyName}*%0A%0A` +
                    `Hello,%0A` +
                    `Please find the digital copy of *${docNumber}* for *₹${amount.toLocaleString()}*.%0A%0A` +
                    `View/Download PDF here:%0A${pdfLink}`;

    window.open(`https://wa.me/${phone}?text=${message}`, '_blank');
  };

  // --- PAYMENT HANDLER ---
  const handleUpdatePayment = async () => {
    if (!configItem) return;
    setIsUpdating(true);
    
    try {
      const res = await fetch(`${API_URL}/api/invoices/${configItem.id}/payment`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json', 
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}` 
        },
        body: JSON.stringify({ amountPaid: configItem.paid, dueDate: configItem.due })
      });

      if (res.ok) {
        const updated = await res.json();
        onUpdateInvoices(prev => prev.map(i => i.id === updated.id ? updated : i));
        setConfigItem(null);
      }
    } catch (err) { 
      console.error(err); 
    } finally { 
      setIsUpdating(false); 
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      
      {/* 0. FILTER NOTIFICATION */}
      {showOnlyOutstanding && (
        <div className="bg-indigo-600 p-4 rounded-2xl flex justify-between items-center text-white shadow-lg animate-in slide-in-from-top duration-300">
            <div className="flex items-center gap-3">
                <Icons.History size={20} />
                <div><p className="text-[10px] font-black uppercase opacity-60">Filter Active</p><p className="text-sm font-bold">Showing Outstanding Records</p></div>
            </div>
            <button onClick={onClearFilter} className="px-4 py-2 bg-white text-indigo-600 rounded-xl text-[10px] font-black uppercase shadow-sm">Show All</button>
        </div>
      )}

      {/* 1. SEARCH & ACTION HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
        <div className="relative w-full md:w-96">
          <Icons.Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            placeholder="Search Invoices..." 
            className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-100 outline-none transition-all" 
            value={searchTerm} 
            onChange={(e) => setSearchTerm(e.target.value)} 
          />
        </div>
        <button onClick={onCreateInvoice} className="w-full md:w-auto px-6 py-2.5 bg-blue-600 text-white font-bold rounded-lg flex items-center justify-center hover:bg-blue-700 shadow-lg shadow-blue-100 transition-all">
          <Icons.Plus size={18} /> <span className="ml-2">New Invoice</span>
        </button>
      </div>

      {/* 2. TABLE SECTION */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="min-w-full divide-y divide-gray-100">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Inv # / Date</th>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Party Name</th>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Status</th>
                <th className="px-6 py-4 text-right text-[10px] font-black text-gray-400 uppercase tracking-widest">Total bill</th>
                <th className="px-6 py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredInvoices.map((item) => (
                <tr 
                  key={item.id} 
                  className="hover:bg-gray-50 cursor-pointer group transition-colors" 
                  onClick={() => item.pdfUrl && window.open(item.pdfUrl, '_blank')}
                >
                  <td className="px-6 py-4">
                    <div className="font-bold text-blue-600">
                      {item.invoiceNumber}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {new Date(item.date).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="px-6 py-4 font-semibold text-slate-700">{item.partyName}</td>
                  <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className={`text-[10px] font-black uppercase ${(item.balanceDue || 0) <= 0 ? 'text-green-600' : 'text-red-500'}`}>
                            {(item.balanceDue || 0) <= 0 ? 'Fully Paid' : `Balance: ₹${item.balanceDue.toLocaleString()}`}
                        </span>
                        {item.dueDate && (
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Due: {new Date(item.dueDate).toLocaleDateString()}</span>
                        )}
                      </div>
                  </td>
                  <td className="px-6 py-4 text-right font-black text-slate-900">
                    ₹{(item.amount || 0).toLocaleString()}
                  </td>
                  
                  <td className="px-6 py-4 text-right relative">
                      <button 
                        onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === item.id ? null : item.id); }} 
                        className="p-2 text-slate-400 hover:bg-slate-100 rounded-full transition-all"
                      >
                        <Icons.MoreVertical size={18} />
                      </button>
                      
                      {openMenuId === item.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={(e) => { e.stopPropagation(); setOpenMenuId(null); }}></div>
                          <div className="absolute right-10 top-12 w-52 bg-white rounded-xl shadow-2xl border border-slate-100 z-20 py-2 text-left animate-in zoom-in-95 duration-150">
                              <button 
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  setConfigItem({ 
                                      id: item.id, 
                                      total: item.amount, 
                                      paid: (item.amountPaid || 0), 
                                      due: item.dueDate ? new Date(item.dueDate).toISOString().split('T')[0] : '',
                                      number: item.invoiceNumber
                                  }); 
                                  setOpenMenuId(null); 
                                }} 
                                className="w-full px-4 py-2.5 text-xs font-bold flex items-center gap-3 transition-colors text-slate-600 hover:bg-blue-50 hover:text-blue-600"
                              >
                                  <Icons.Settings size={14} className="text-slate-400" /> Configure Payment
                              </button>

                              <button 
                                onClick={(e) => { e.stopPropagation(); handleShareWhatsApp(item); setOpenMenuId(null); }} 
                                className="w-full px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-green-50 hover:text-green-600 flex items-center gap-3 transition-colors"
                              >
                                <Icons.Share size={14} className="text-slate-400" /> Share via WhatsApp
                              </button>
                              
                              <button 
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  onViewInvoice(item); 
                                  setOpenMenuId(null); 
                                }} 
                                className="w-full px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 flex items-center gap-3 transition-colors"
                              >
                                <Icons.Edit size={14} className="text-slate-400" /> Edit Invoice
                              </button>

                              <div className="h-px bg-slate-100 my-1 mx-2"></div>

                              <button 
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  onDeleteInvoice(item.id); 
                                  setOpenMenuId(null); 
                                }} 
                                className="w-full px-4 py-2.5 text-xs font-bold text-red-500 hover:bg-red-50 flex items-center gap-3 transition-colors"
                              >
                                <Icons.Trash size={14} /> Remove Record
                              </button>
                          </div>
                        </>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. PAYMENT MODAL */}
      {configItem && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-5 border-b flex justify-between items-center bg-slate-50/50">
                  <div>
                    <h3 className="font-black text-slate-800 uppercase text-xs">Payment Config</h3>
                    <p className="text-[10px] font-bold text-blue-600 uppercase">{configItem.number}</p>
                  </div>
                  <button onClick={() => setConfigItem(null)} className="text-slate-400 hover:text-slate-600"><Icons.Close size={20}/></button>
                </div>

                <div className="p-6 space-y-5">
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Total Bill Amount</label>
                      <div className="text-xl font-black text-slate-900">₹{configItem.total?.toLocaleString()}</div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-black uppercase block mb-1 text-blue-600">Amt. Paid</label>
                        <input 
                          type="number" 
                          className="w-full p-3 border border-blue-100 bg-blue-50 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-blue-200 transition-all" 
                          value={configItem.paid} 
                          onChange={(e) => setConfigItem({...configItem, paid: Number(e.target.value)})} 
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-red-600 uppercase block mb-1">Remaining</label>
                        <div className="p-3 bg-red-50 text-red-600 border border-red-100 rounded-xl text-sm font-bold">
                          ₹{(configItem.total - configItem.paid).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Payment Due Date</label>
                      <input 
                        type="date" 
                        className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold outline-none focus:border-blue-500 transition-all" 
                        value={configItem.due} 
                        onChange={(e) => setConfigItem({...configItem, due: e.target.value})} 
                      />
                    </div>

                    <button 
                      onClick={handleUpdatePayment} 
                      disabled={isUpdating}
                      className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl shadow-xl hover:bg-black transition-all uppercase tracking-widest text-xs disabled:opacity-50"
                    >
                      {isUpdating ? 'Updating...' : 'Update Record'}
                    </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default InvoicesView;