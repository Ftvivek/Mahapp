import React, { useState } from 'react';
import type { Invoice, Product, Quotation } from '../types';
import { Icons } from '../constants';

interface DashboardProps {
  stats: {
    totalSales: number;
    lowStockCount: number;
    pendingInvoices: number;
  };
  invoices: Invoice[];
  products: Product[];
  quotations: Quotation[]; 
  onViewOutstanding: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ stats, invoices, products, quotations, onViewOutstanding }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  
  // --- STATE: TRACK SELECTED DAY DATA ---
  const [selectedDayData, setSelectedDayData] = useState<{
    day: number;
    madeList: (Invoice | Quotation)[];
    paidList: (Invoice | Quotation)[];
    dueList: (Invoice | Quotation)[];
  } | null>(null);

  const lowStockItems = products.filter(p => p.stock <= (p.minStock || 0));
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const daysShort = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // --- HELPER: Merge Performa Quotes with Invoices for Calendar tracking ---
  const getMergedDocs = () => {
    const performas = quotations.filter(q => (q as any).isPerformaInvoice === true || (q as any).isPerforma === true);
    return [...invoices, ...performas];
  };

  // --- CALENDAR UTILS ---
  const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();

  const handleDayClick = (day: number) => {
    const allDocs = getMergedDocs();

    // 1. Documents Created Today
    const madeList = allDocs.filter(doc => {
      const dateVal = (doc as Invoice).date || (doc as Quotation).offerDate;
      const d = new Date(dateVal);
      return d.getDate() === day && 
             d.getMonth() === currentDate.getMonth() && 
             d.getFullYear() === currentDate.getFullYear();
    });

    // 2. Payments Recorded Today (FIXED WITH TYPE CAST)
    const paidList = madeList.filter(doc => ((doc as any).amountPaid || 0) > 0);

    // 3. Amount Due Today (FIXED WITH TYPE CAST)
    const dueList = allDocs.filter(doc => {
      const dDate = (doc as any).dueDate;
      if (!dDate) return false;
      const d = new Date(dDate);
      return d.getDate() === day && 
             d.getMonth() === currentDate.getMonth() && 
             d.getFullYear() === currentDate.getFullYear();
    });

    setSelectedDayData({ day, madeList, paidList, dueList });
  };

  const handleViewDoc = (doc: any) => {
    if (doc.pdfUrl) {
      window.open(doc.pdfUrl, '_blank');
    } else {
      alert("PDF not available for this record.");
    }
  };

  const hasActivity = (day: number) => {
    return getMergedDocs().some(doc => {
      const dateVal = (doc as Invoice).date || (doc as Quotation).offerDate;
      const d = new Date(dateVal);
      return d.getDate() === day && d.getMonth() === currentDate.getMonth();
    });
  };

  const isToday = (day: number) => {
    const today = new Date();
    return today.getDate() === day && 
           today.getMonth() === currentDate.getMonth() && 
           today.getFullYear() === currentDate.getFullYear();
  };

  return (
    <div className="space-y-6 lg:space-y-8 animate-in fade-in duration-500">
      
      {/* 1. TOP STATS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
        <div className="bg-white p-5 lg:p-6 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Revenue</p>
          <p className="text-2xl lg:text-3xl font-black mt-2 text-blue-600">₹{stats.totalSales.toLocaleString()}</p>
        </div>
        
        <div className="bg-white p-5 lg:p-6 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Inventory Alerts</p>
          <p className="text-2xl lg:text-3xl font-black mt-2 text-orange-600">{stats.lowStockCount}</p>
        </div>

        <button 
          onClick={onViewOutstanding}
          className="bg-white p-5 lg:p-6 rounded-2xl border border-slate-100 shadow-sm text-left hover:border-indigo-200 transition-all group relative overflow-hidden"
        >
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Outstanding</p>
          <div className="flex justify-between items-end">
            <p className="text-2xl lg:text-3xl font-black mt-2 text-indigo-600">{stats.pendingInvoices}</p>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl group-hover:translate-x-1 transition-transform">
                <Icons.ChevronRight size={20} />
            </div>
          </div>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
        
        {/* 2. CALENDAR VIEW */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Business Calendar</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase">{monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1))} className="p-2 hover:bg-blue-50 hover:text-blue-600 rounded-xl text-slate-400 border border-slate-100 transition-all active:scale-90">
                <Icons.ChevronLeft size={18} />
              </button>
              <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1))} className="p-2 hover:bg-blue-50 hover:text-blue-600 rounded-xl text-slate-400 border border-slate-100 transition-all active:scale-90">
                <Icons.ChevronRight size={18} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {daysShort.map(d => (
              <div key={d} className="text-center py-2 text-[10px] font-black text-slate-300 uppercase tracking-tighter">{d}</div>
            ))}
            
            {[...Array(firstDayOfMonth)].map((_, i) => (
              <div key={`empty-${i}`} className="h-12 lg:h-14"></div>
            ))}
            
            {[...Array(daysInMonth(currentDate.getFullYear(), currentDate.getMonth()))].map((_, i) => {
              const day = i + 1;
              const activeToday = isToday(day);
              const hasDoc = hasActivity(day);

              return (
                <button 
                  key={day} 
                  onClick={() => handleDayClick(day)}
                  className="relative h-12 lg:h-14 flex items-center justify-center group cursor-pointer hover:bg-slate-50 rounded-xl transition-all"
                >
                  {activeToday && (
                    <div className="absolute inset-2 bg-blue-600 rounded-xl shadow-lg shadow-blue-100"></div>
                  )}
                  
                  <span className={`relative text-xs font-black transition-colors ${activeToday ? 'text-white' : 'text-slate-600'}`}>
                    {day}
                  </span>

                  {hasDoc && !activeToday && (
                    <div className="absolute bottom-2 w-1 h-1 bg-blue-400 rounded-full"></div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. STOCK ALERTS */}
        <div className="bg-white p-4 lg:p-6 rounded-2xl border border-slate-100 shadow-sm">
          <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest mb-4">Stock Alerts</h3>
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <tbody className="divide-y divide-slate-50">
                {lowStockItems.length > 0 ? (
                  lowStockItems.slice(0, 8).map(p => (
                    <tr key={p.id} className="text-xs hover:bg-slate-50/50 transition-colors">
                      <td className="py-4 font-bold text-slate-700 truncate max-w-[150px]">{p.name}</td>
                      <td className="py-4 text-right">
                        <span className="text-[9px] font-black text-red-600 bg-red-50 px-2.5 py-1 rounded-lg uppercase">
                          Low: {p.stock}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="py-12 text-center text-xs font-bold text-slate-400 uppercase tracking-widest">All levels optimal</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* --- 4. DAILY SUMMARY MODAL --- */}
      {selectedDayData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-200">
            
            <div className="p-5 border-b flex justify-between items-center bg-slate-50/30">
              <div>
                  <h3 className="font-black text-slate-800 uppercase text-sm">Daily Summary</h3>
                  <p className="text-[10px] font-bold text-blue-600 uppercase">{selectedDayData.day} {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</p>
              </div>
              <button onClick={() => setSelectedDayData(null)} className="text-slate-400 hover:text-slate-600">
                  <Icons.Close size={20}/>
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
              
              {/* SECTION: DOCUMENTS MADE */}
              <div className="space-y-2">
                <div className="flex justify-between items-end border-b pb-1">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Documents Created</p>
                  <p className="text-sm font-black text-blue-600">
                    ₹{selectedDayData.madeList.reduce((s, i) => s + ((i as any).amount || (i as any).total || 0), 0).toLocaleString()}
                  </p>
                </div>
                <div className="space-y-1">
                  {selectedDayData.madeList.length > 0 ? selectedDayData.madeList.map((doc: any) => (
                    <div 
                      key={doc.id} 
                      onClick={() => handleViewDoc(doc)}
                      className="flex justify-between items-center text-[10px] font-bold bg-slate-50 p-2.5 rounded-xl border border-transparent hover:border-blue-200 hover:bg-blue-50/30 cursor-pointer transition-all group"
                    >
                      <div className="flex flex-col">
                        <span className="text-slate-700 uppercase">{doc.invoiceNumber || doc.quotationNumber}</span>
                        <span className="text-slate-400 font-medium">{doc.partyName}</span>
                      </div>
                      <span className="text-slate-900 font-black">₹{(doc.amount || doc.total || 0).toLocaleString()}</span>
                    </div>
                  )) : <p className="text-[9px] text-slate-300 italic px-2">No documents created.</p>}
                </div>
              </div>

              {/* SECTION: PAYMENTS RECEIVED */}
              <div className="space-y-2">
                <div className="flex justify-between items-end border-b pb-1">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Payments Received</p>
                  <p className="text-sm font-black text-green-600">
                    ₹{selectedDayData.paidList.reduce((s, i) => s + ((i as any).amountPaid || 0), 0).toLocaleString()}
                  </p>
                </div>
                <div className="space-y-1">
                  {selectedDayData.paidList.length > 0 ? selectedDayData.paidList.map((doc: any) => (
                    <div 
                      key={doc.id} 
                      onClick={() => handleViewDoc(doc)}
                      className="flex justify-between items-center text-[10px] font-bold bg-green-50/50 p-2.5 rounded-xl border border-green-100 hover:bg-green-50 cursor-pointer transition-all"
                    >
                      <div className="flex flex-col">
                        <span className="text-green-800 uppercase">{doc.invoiceNumber || doc.quotationNumber}</span>
                        <span className="text-green-600/60 font-medium">{doc.partyName}</span>
                      </div>
                      <span className="text-green-900 font-black">₹{doc.amountPaid?.toLocaleString()}</span>
                    </div>
                  )) : <p className="text-[9px] text-slate-300 italic px-2">No payments logged today.</p>}
                </div>
              </div>

              {/* SECTION: AMOUNT DUE TODAY */}
              <div className="space-y-2">
                <div className="flex justify-between items-end border-b pb-1">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Amount Due Today</p>
                  <p className="text-sm font-black text-red-600">
                    ₹{selectedDayData.dueList.reduce((s, i) => s + ((i as any).balanceDue || 0), 0).toLocaleString()}
                  </p>
                </div>
                <div className="space-y-1">
                  {selectedDayData.dueList.length > 0 ? selectedDayData.dueList.map((doc: any) => (
                    <div 
                      key={doc.id} 
                      onClick={() => handleViewDoc(doc)}
                      className="flex justify-between items-center text-[10px] font-bold bg-red-50/50 p-2.5 rounded-xl border border-red-100 hover:bg-red-50 cursor-pointer transition-all"
                    >
                      <div className="flex flex-col">
                        <span className="text-red-800 uppercase">{doc.invoiceNumber || doc.quotationNumber}</span>
                        <span className="text-red-600/60 font-medium">{doc.partyName}</span>
                      </div>
                      <span className="text-red-900 font-black">₹{doc.balanceDue?.toLocaleString()}</span>
                    </div>
                  )) : <p className="text-[9px] text-slate-300 italic px-2">No payments due today.</p>}
                </div>
              </div>

            </div>
            
            <div className="p-4 bg-slate-50/50 border-t border-slate-100">
                <button 
                    onClick={() => setSelectedDayData(null)}
                    className="w-full py-3.5 bg-slate-900 text-white font-black rounded-2xl text-[10px] uppercase tracking-widest hover:bg-black transition-all shadow-xl"
                >
                    Back to Dashboard
                </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;