import React, { useState, useMemo } from 'react';
import type { Quotation } from '../types';
import { Icons } from '../constants';

interface QuotationsViewProps {
  quotations: Quotation[];
  onCreate: () => void;
  onView: (quotation: Quotation) => void;
  onDelete: (id: string) => void;
  onConvertToInvoice: (quotation: Quotation) => void; // Added this
}

const QuotationsView: React.FC<QuotationsViewProps> = ({ 
  quotations, 
  onCreate, 
  onView, 
  onDelete, 
  onConvertToInvoice // Destructured here
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Filter quotations based on search term
  const filteredQuotations = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return quotations;

    return quotations.filter(q => {
      const dateStr = new Date(q.offerDate).toLocaleDateString().toLowerCase();
      return (
        q.quotationNumber.toLowerCase().includes(term) ||
        q.partyName.toLowerCase().includes(term) ||
        (q.reference && q.reference.toLowerCase().includes(term)) ||
        dateStr.includes(term) ||
        q.total?.toString().includes(term)
      );
    });
  }, [quotations, searchTerm]);

  const handleRowClick = (q: Quotation) => {
    if (q.pdfUrl) {
      window.open(q.pdfUrl, '_blank');
    } else {
      onView(q);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* 1. Header with Search and New Button */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
        <div className="relative w-full md:w-96">
          <Icons.Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Search Quotation #, Customer, Ref..."
            className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <Icons.Close size={16} />
            </button>
          )}
        </div>

        <button
          onClick={onCreate}
          className="w-full md:w-auto px-6 py-2.5 bg-indigo-600 text-white font-bold rounded-lg flex items-center justify-center hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
        >
          <Icons.Plus size={18} />
          <span className="ml-2">New Quotation</span>
        </button>
      </div>

      {/* 2. Quotations Table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="min-w-full divide-y divide-gray-100">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Quotation #</th>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Offer Date</th>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Customer</th>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Ref</th>
                <th className="px-6 py-4 text-right text-[10px] font-black text-gray-400 uppercase tracking-widest">Total Amount</th>
                <th className="px-6 py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredQuotations.length > 0 ? (
                filteredQuotations.map(q => (
                  <tr
                    key={q.id}
                    className="hover:bg-gray-50 transition-colors cursor-pointer group"
                    onClick={() => handleRowClick(q)}
                  >
                    <td className="px-6 py-4">
                      <div className="font-bold text-indigo-600">{q.quotationNumber}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {new Date(q.offerDate).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-700">
                      {q.partyName}
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-500 italic">
                      {q.reference || '---'}
                    </td>
                    <td className="px-6 py-4 text-right font-black text-slate-900">
                      ₹{(q.total || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-6 py-4 text-right relative">
                      <button 
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          setOpenMenuId(openMenuId === q.id ? null : q.id); 
                        }} 
                        className="p-2 hover:bg-slate-100 rounded-full text-slate-400 transition-colors"
                      >
                        <Icons.MoreVertical size={18} />
                      </button>
                      
                      {openMenuId === q.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={(e) => { e.stopPropagation(); setOpenMenuId(null); }}></div>
                          <div className="absolute right-10 top-12 w-56 bg-white rounded-xl shadow-2xl border border-slate-100 z-20 py-2 text-left animate-in fade-in zoom-in-95 duration-150">
                            <button 
                              onClick={(e) => { e.stopPropagation(); if(q.pdfUrl) window.open(q.pdfUrl, '_blank'); else alert("No PDF generated"); }} 
                              className="w-full px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-blue-50 flex items-center gap-3"
                            >
                              <Icons.FileText size={14}/> View PDF
                            </button>
                            <button 
                              onClick={(e) => { e.stopPropagation(); onView(q); setOpenMenuId(null); }} 
                              className="w-full px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-blue-50 flex items-center gap-3"
                            >
                              <Icons.Edit size={14}/> Edit Quotation
                            </button>
                            <button 
                              onClick={(e) => { e.stopPropagation(); onDelete(q.id); setOpenMenuId(null); }} 
                              className="w-full px-4 py-2.5 text-xs font-bold text-red-500 hover:bg-red-50 flex items-center gap-3"
                            >
                              <Icons.Trash size={14}/> Delete Permanent
                            </button>
                            
                            <div className="h-px bg-slate-100 my-1 mx-2"></div>
                            
                            <button 
                              onClick={(e) => { 
                                e.stopPropagation(); 
                                onConvertToInvoice(q); 
                                setOpenMenuId(null); 
                              }}
                              className="w-full px-4 py-2.5 text-xs font-black text-indigo-600 hover:bg-indigo-50 flex items-center gap-3"
                            >
                              <Icons.Save size={14}/> Convert into Invoice
                            </button>
                          </div>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400 font-medium uppercase text-[10px] tracking-widest">
                    {searchTerm ? 'No matching quotation records found.' : 'No quotations created yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default QuotationsView;