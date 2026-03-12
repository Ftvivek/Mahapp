import React, { useState, useMemo, useEffect } from 'react';
import html2pdf from 'html2pdf.js';
import type { Party, Product, Quotation, InvoiceItem, InvoicePartyInfo, BusinessProfile } from '../types';
import { Icons } from '../constants';
import './QuotationForm.css';

import { API_URL } from '../config';

interface QuotationFormProps {
  parties: Party[];
  products: Product[];
  businessProfile: BusinessProfile;
  onSubmit: (quotation: Quotation) => void;
  onCancel: () => void;
  initialQuotation?: Quotation | null;
}

const QuotationForm: React.FC<QuotationFormProps> = ({ parties, products, businessProfile, onSubmit, onCancel, initialQuotation }) => {
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [zoom, setZoom] = useState(0.85);
  const [selectedPartyId, setSelectedPartyId] = useState(initialQuotation?.partyId || '');
  const [isSaving, setIsSaving] = useState(false);

  const [qNum, setQNum] = useState(initialQuotation?.quotationNumber || `MESPL/QTN/2025-26/${Math.floor(Date.now() / 1000).toString().slice(-4)}`);
  const [qDate, setQDate] = useState(initialQuotation?.offerDate || new Date().toISOString().split('T')[0]);
  const [refText, setRefText] = useState(initialQuotation?.reference || 'Verbal Discussion');
  const [kindAttn, setKindAttn] = useState(initialQuotation?.kindAttention || '');
  const [subject] = useState("This is further to the reference to discussion had with you, first of all we wish to thank you for giving us opportunity. We are very please to submit our best offer as below.");
  const [packagingForwarding, setPackagingForwarding] = useState(initialQuotation?.packagingForwarding || '');

  const [billedTo, setBilledTo] = useState<InvoicePartyInfo>(initialQuotation?.billedTo || {
    name: '', address: '', gstin: '', stateCode: '', contactNumber: '', contactPerson: '', email: ''
  });

  const [items, setItems] = useState<InvoiceItem[]>(initialQuotation?.items || [
    { productId: '', name: '', quantity: 1, rate: 0, amount: 0 }
  ]);

  const [terms] = useState<string[]>(initialQuotation?.terms || [
    "TAX: GST as applicable",
    "FREIGHT: Extra & as actual to your account.",
    "PAYMENT: 100% in advance along with purchase order.",
    "DELIVERY: 6-8 days after receipt of payment."
  ]);

  useEffect(() => {
    const p = parties.find(x => x.id === selectedPartyId);
    if(p) {
      setBilledTo({
        name: p.name, address: p.billingAddress || p.address, gstin: p.gstin || '',
        stateCode: p.state || '27 (Maharashtra)', contactNumber: p.phone || '',
        email: p.email || '', contactPerson: p.customerName || p.name
      });
      if (!kindAttn) setKindAttn(p.customerName || p.name);
    }
  }, [selectedPartyId, parties, kindAttn]);

  const calculations = useMemo(() => {
    const subtotal = items.reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
    const taxable = subtotal + Number(packagingForwarding);
    const taxAmount = taxable * 0.18;
    const grandTotalRaw = taxable + taxAmount;
    const total = Math.round(grandTotalRaw);
    const roundingOff = total - grandTotalRaw;
    return { subtotal, taxAmount, total, roundingOff };
  }, [items, packagingForwarding]);

  const getPanFromGst = (gst: string) => {
    if (gst && gst.length >= 12) return gst.substring(2, 12);
    return "N/A";
  };

  const pages = useMemo(() => {
    if (items.length === 0) return [];

    const A4_HEIGHT = 1060;        
    const HEADER_HEIGHT = 440;     
    const ROW_HEIGHT = 36;         
    const TOTALS_HEIGHT = 165;     
    const TERMS_HEIGHT = 100;      
    const BANK_SIGN_HEIGHT = 180;  
    const MINI_HEADER_HEIGHT = 60; 

    const result: { items: InvoiceItem[]; showTotals: boolean; showTerms: boolean; showBank: boolean; isFirst: boolean }[] = [];
    let itemsToProcess = [...items];
    let currentHeight = HEADER_HEIGHT;

    const createNewPage = (isFirst: boolean) => ({
      items: [] as InvoiceItem[], showTotals: false, showTerms: false, showBank: false, isFirst
    });

    let currentPage = createNewPage(true);

    while (itemsToProcess.length > 0) {
      if (currentHeight + ROW_HEIGHT <= A4_HEIGHT - 50) {
        currentPage.items.push(itemsToProcess.shift()!);
        currentHeight += ROW_HEIGHT;
      } else {
        result.push(currentPage);
        currentPage = createNewPage(false);
        currentHeight = MINI_HEADER_HEIGHT;
      }
    }

    if (currentHeight + TOTALS_HEIGHT <= A4_HEIGHT - 30) {
      currentPage.showTotals = true;
      currentHeight += TOTALS_HEIGHT;
    } else {
      result.push(currentPage);
      currentPage = createNewPage(false);
      currentPage.showTotals = true;
      currentHeight = MINI_HEADER_HEIGHT + TOTALS_HEIGHT;
    }

    if (currentHeight + TERMS_HEIGHT <= A4_HEIGHT - 30) {
      currentPage.showTerms = true;
      currentHeight += TERMS_HEIGHT;
    } else {
      result.push(currentPage);
      currentPage = createNewPage(false);
      currentPage.showTerms = true;
      currentHeight = MINI_HEADER_HEIGHT + TERMS_HEIGHT;
    }

    if (currentHeight + BANK_SIGN_HEIGHT <= A4_HEIGHT - 20) {
      currentPage.showBank = true;
    } else {
      result.push(currentPage);
      currentPage = createNewPage(false);
      currentPage.showBank = true;
    }

    result.push(currentPage);
    return result;
  }, [items, packagingForwarding, terms]);

  const numberToWords = (num: number): string => {
    const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const makeWords = (n: number): string => {
      if (n < 20) return a[n];
      if (n < 100) return b[Math.floor(n / 10)] + ' ' + a[n % 10];
      if (n < 1000) return a[Math.floor(n / 100)] + 'Hundred ' + makeWords(n % 100);
      if (n < 100000) return makeWords(Math.floor(n / 1000)) + 'Thousand ' + makeWords(n % 1000);
      if (n < 10000000) return makeWords(Math.floor(n / 100000)) + 'Lakh ' + makeWords(n % 100000);
      return makeWords(Math.floor(n / 10000000)) + 'Crore ' + makeWords(n % 10000000);
    };
    const result = makeWords(Math.floor(num));
    return result ? result + 'Only' : 'Zero Only';
  };

  const generatePdfBlob = async () => {
    const original = document.getElementById('quotation-capture-area');
    if (!original) return;

    const clone = original.cloneNode(true) as HTMLElement;
    
    // Completely strip out the wrapper styles that break the PDF format
    clone.style.transform = 'none';
    clone.style.width = '210mm';
    clone.style.height = 'auto';
    clone.style.margin = '0';
    clone.style.padding = '0';
    clone.style.gap = '0';
    clone.style.background = 'white';
    clone.style.overflow = 'visible';
    
    const pgs = clone.querySelectorAll('.quotation-paper');
    pgs.forEach((p) => {
      const pageEl = p as HTMLElement;
      pageEl.style.transform = 'none';
      pageEl.style.margin = '0';
      pageEl.style.marginBottom = '0';
      pageEl.style.boxShadow = 'none';
      pageEl.style.pageBreakAfter = 'always';

      const indicator = pageEl.querySelector('.no-print');
      if (indicator) indicator.remove();
    });

    const clonedImages = clone.querySelectorAll('img');
    await Promise.all(Array.from(clonedImages).map((img) => {
      return new Promise((resolve) => {
        const src = img.src;
        if (!src) return resolve(true);
        img.crossOrigin = "Anonymous";
        img.src = `${src}${src.includes('?') ? '&' : '?'}t=${Date.now()}`;
        img.onload = resolve;
        img.onerror = resolve;
      });
    }));

    const opt = {
      margin: 0,
      filename: `${qNum.replace(/\//g, '-')}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 3, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    try {
      const pdf = await (html2pdf() as any).from(clone).set(opt).outputPdf('datauristring');
      return pdf;
    } catch (err) {
      throw err;
    }
  };

  const handleFinalSave = async () => {
    if (!selectedPartyId) return alert("Please select a customer.");
    setIsSaving(true);
    try {
      const pdfDataUri = await generatePdfBlob();
      const payload = {
        partyId: selectedPartyId, quotationNumber: qNum, offerDate: qDate,
        partyName: billedTo.name, reference: refText, kindAttention: kindAttn,
        items, terms, billedTo, packagingForwarding,
        total: calculations.total, pdfBlob: pdfDataUri?.split(',')[1]
      };
      const token = localStorage.getItem('auth_token');
      const res = await fetch(`${API_URL}/api/save-quotation`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      if (res.ok) { alert("Quotation Saved!"); onSubmit(await res.json()); }
    } catch (err) { alert("Error saving"); } finally { setIsSaving(false); }
  };

  const handlePrint = () => {
    const originalContent = document.getElementById('quotation-capture-area');
    if (!originalContent) return;

    const clone = originalContent.cloneNode(true) as HTMLElement;
    clone.style.transform = 'none';
    clone.style.padding = '0';
    clone.style.margin = '0';
    clone.style.gap = '0';
    clone.style.overflow = 'visible';
    clone.style.height = 'auto';
    clone.style.background = 'white';
    
    const pgs = clone.querySelectorAll('.quotation-paper');
    pgs.forEach((p) => {
      const el = p as HTMLElement;
      el.style.transform = 'none';
      el.style.margin = '0';
      el.style.marginBottom = '0';
      el.style.boxShadow = 'none';
      el.style.pageBreakAfter = 'always';
    });

    const renderContainer = document.createElement('div');
    renderContainer.id = 'print-magic-container'; 
    renderContainer.appendChild(clone);
    document.body.appendChild(renderContainer);
    
    window.print();
    
    document.body.removeChild(renderContainer);
  };

  const updateItem = (index: number, field: keyof InvoiceItem, value: any) => {
    const newItems = [...items];
    const item = { ...newItems[index] };
    if (field === 'productId') {
      const prod = products.find(p => p.id === value);
      if (prod) { item.productId = prod.id; item.name = prod.name; item.rate = prod.price; }
    } else { (item as any)[field] = value; }
    item.amount = (Number(item.quantity) || 0) * (Number(item.rate) || 0);
    newItems[index] = item;
    setItems(newItems);
  };

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.1, 1.2));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.1, 0.5));
  return (
    <div className="quotation-wrapper">
      <aside className={`q-editor-pane no-print custom-scrollbar ${mobileTab === 'edit' ? 'mobile-active' : 'mobile-hidden'}`}>
        <div className="q-editor-header">
          <div className="q-title"><h2>Quotation Editor</h2><p>MAHACON ERP</p></div>
          <button onClick={onCancel} className="text-gray-400 hover:text-red-500"><Icons.Close size={20}/></button>
        </div>
        <div className="q-editor-scroll">
          <div className="space-y-4">
            <div className="q-input-group"><label>CUSTOMER</label>
              <select value={selectedPartyId} onChange={e => setSelectedPartyId(e.target.value)}>
                <option value="">Select Customer...</option>
                {parties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="q-input-group"><label>QTN #</label><input value={qNum} onChange={e => setQNum(e.target.value)} /></div>
              <div className="q-input-group"><label>DATE</label><input type="date" value={qDate} onChange={e => setQDate(e.target.value)} /></div>
            </div>
            <div className="q-input-group"><label>KIND ATTN</label><input value={kindAttn} onChange={e => setKindAttn(e.target.value)} /></div>
            <div className="q-input-group"><label>REFERENCE</label><input value={refText} onChange={e => setRefText(e.target.value)} /></div>
            <div className="q-input-group"><label>P & F CHARGES</label><input type="number" value={packagingForwarding} onChange={e => setPackagingForwarding(Number(e.target.value))} /></div>
            <button onClick={() => setItems([...items, {productId:'', name:'', quantity:1, rate:0, amount:0}])} className="text-indigo-600 text-xs font-bold">+ Add Item</button>
            {items.map((it, idx) => (
              <div key={idx} className="q-item-box">
                <select value={it.productId} onChange={e => updateItem(idx, 'productId', e.target.value)}>
                  <option value="">Select Product...</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <div className="flex gap-2">
                  <input type="number" placeholder="Qty" value={it.quantity} onChange={e => updateItem(idx, 'quantity', e.target.value)} />
                  <input type="number" placeholder="Rate" value={it.rate} onChange={e => updateItem(idx, 'rate', e.target.value)} />
                  <button onClick={() => setItems(items.filter((_, i) => i !== idx))} className="text-red-400">&times;</button>
                </div>
              </div>
            ))}
            <button onClick={handleFinalSave} disabled={isSaving} className="w-full bg-indigo-600 text-white py-3 rounded-lg font-bold mt-4">{isSaving ? 'Saving...' : 'Save Quotation'}</button>
          </div>
        </div>
      </aside>

      <main className={`q-preview-pane ${mobileTab === 'preview' ? 'mobile-active' : 'mobile-hidden'}`}>
        <div className="q-toolbar no-print">
           <input type="range" min="0.5" max="1.2" step="0.1" value={zoom} onChange={e => setZoom(parseFloat(e.target.value))} />
           <div className="flex gap-2">
             <button onClick={handleFinalSave} className="bg-indigo-600 text-white px-6 py-2 rounded-xl font-bold flex items-center gap-2"><Icons.Save size={18}/> Save</button>
             <button onClick={handlePrint} className="bg-slate-900 text-white px-6 py-2 rounded-xl font-bold flex items-center gap-2"><Icons.FileText size={18}/> Print</button>
           </div>
        </div>
        
        <div className="q-viewport custom-scrollbar" id="quotation-capture-area">
          {pages.map((page, pageIndex) => {
            const itemsBefore = pages.slice(0, pageIndex).reduce((acc, p) => acc + p.items.length, 0);

            return (
              <div key={pageIndex} className="quotation-paper" style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}>
                <div className="qt-outer-box">
                  <div className="no-print" style={{ position: 'absolute', top: '-25px', left: '0', fontSize: '10px', fontWeight: 'bold', color: '#fff' }}>PAGE {pageIndex + 1}</div>
                  
                  {page.isFirst ? (
                    <>
                      <div className="qt-header">
                        <div className="qt-logo">{businessProfile.logo && <img src={businessProfile.logo} alt="logo" />}</div>
                        <div className="qt-header-details">
                          <h1>{businessProfile.companyName}</h1>
                          <p>{businessProfile.address}, {businessProfile.city}, {businessProfile.state}-{businessProfile.pincode}</p>
                          <p>CIN: {businessProfile.cin || 'N/A'} | Email: {businessProfile.email}</p>
                        </div>
                      </div>
                      <div className="qt-banner">Quotation / Proforma Invoice</div>
                      <table className="qt-info-table">
                        <tbody>
                          <tr>
                            <td>
                              <div className="qt-row-line"><span className="qt-label">Customer Name</span><span className="qt-colon">:</span><b className="text-blue-800">{billedTo.name}</b></div>
                              <div className="qt-row-line"><span className="qt-label">Address</span><span className="qt-colon">:</span><span>{billedTo.address}</span></div>
                              <div className="qt-row-line"><span className="qt-label">GST Number</span><span className="qt-colon">:</span><b className="text-blue-800">{billedTo.gstin}</b></div>
                              <div className="qt-row-line"><span className="qt-label">PAN Number</span><span className="qt-colon">:</span><b className="text-blue-800">{getPanFromGst(billedTo.gstin)}</b></div>
                              <div className="qt-row-line"><span className="qt-label">Kind Attention</span><span className="qt-colon">:</span><b className="text-blue-800">{kindAttn}</b></div>
                              <div className="qt-row-line"><span className="qt-label">Mobile No</span><span className="qt-colon">:</span><b className="text-blue-800">{billedTo.contactNumber}</b></div>
                            </td>
                            <td>
                              <div className="qt-row-line"><span className="qt-label">Quotation Number</span><span className="qt-colon">:</span><b className="text-blue-800">{qNum}</b></div>
                              <div className="qt-row-line"><span className="qt-label">Offer Date</span><span className="qt-colon">:</span><b className="text-blue-800">{qDate.split('-').reverse().join('.')}</b></div>
                              <div className="qt-row-line"><span className="qt-label">Reference</span><span className="qt-colon">:</span><b className="text-blue-800">{refText}</b></div>
                              <div className="qt-row-line"><span className="qt-label">Our GST Number</span><span className="qt-colon">:</span><b className="text-blue-800">{businessProfile.gstin}</b></div>
                              <div className="qt-row-line"><span className="qt-label">Our PAN Number</span><span className="qt-colon">:</span><b className="text-blue-800">{businessProfile.pan || getPanFromGst(businessProfile.gstin)}</b></div>
                              <div className="qt-row-line"><span className="qt-label">Mob.</span><span className="qt-colon">:</span><b className="text-blue-800">{businessProfile.phone}</b></div>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                      <div className="qt-subject-area"><b>Dear Sir,</b><br/>{subject}</div>
                    </>
                  ) : (
                    <div className="p-2 border-b border-black text-center bg-gray-50">
                      <span className="text-[10px] font-bold uppercase">{businessProfile.companyName} - {qNum} (Continued Page {pageIndex + 1})</span>
                    </div>
                  )}

                  {/* ONLY show Items Table header if there are actually items on this page */}
                  {page.items.length > 0 && (
                    <table className="qt-items-table">
                      <thead>
                        <tr>
                          <th style={{width: '40px'}}>Sr.</th>
                          <th>Description of Goods</th>
                          <th style={{width: '60px'}}>Qty</th>
                          <th style={{width: '90px'}}>Rate</th>
                          <th style={{width: '100px'}}>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map((it, i) => (
                          <tr key={i} style={{ height: '36px' }}>
                            <td className="text-center">{itemsBefore + i + 1}</td>
                            <td className="font-bold">{it.name}</td>
                            <td className="text-center">{it.quantity}</td>
                            <td className="text-center">{Number(it.rate).toFixed(2)}</td>
                            <td className="text-right font-bold">{Number(it.amount).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  {page.showTotals && (
                    <table className="qt-items-table" style={{ borderTop: page.items.length > 0 ? 'none' : undefined }}>
                      <tbody>
                        <tr style={{ background: '#f9fafb' }}>
                          <td colSpan={2} rowSpan={4} style={{ width: '60%', verticalAlign: 'top', padding: '8px', borderRight: '1px solid black' }}>
                            <div className="text-[9px] font-bold text-gray-500 uppercase">Amount in Words:</div>
                            <div className="text-[10px] font-bold italic">INR {numberToWords(calculations.total)}</div>
                          </td>
                          <td colSpan={2} className="qt-total-label">Sub Total</td>
                          <td className="qt-total-val">{calculations.subtotal.toFixed(2)}</td>
                        </tr>
                        <tr>
                          <td colSpan={2} className="qt-total-label">P & F Charges</td>
                          <td className="qt-total-val">{Number(packagingForwarding).toFixed(2)}</td>
                        </tr>
                        <tr>
                          <td colSpan={2} className="qt-total-label">GST @ 18%</td>
                          <td className="qt-total-val">{calculations.taxAmount.toFixed(2)}</td>
                        </tr>
                        <tr style={{ background: '#eff6ff' }}>
                          <td colSpan={2} className="qt-total-label font-black">Grand Total</td>
                          <td className="qt-total-val font-black">{calculations.total.toFixed(2)}</td>
                        </tr>
                      </tbody>
                    </table>
                  )}

                  {page.showTerms && (
                    <div className="qt-terms-box p-3 border-t border-black">
                      <div className="qt-terms-title">Terms & Conditions:</div>
                      <div className="qt-terms-content">
                        {terms.map((t, idx) => t && <div key={idx}>• {t}</div>)}
                      </div>
                    </div>
                  )}

                  {page.showBank && (
                    <div className="qt-signatory-section border-t border-black">
                      <table className="qt-bank-table w-full border-collapse">
                        <tbody>
                          <tr>
                            <td style={{width: '120px'}} className="text-red-600 border border-black p-2 font-bold">Bank Details</td>
                            <td className="text-blue-800 font-bold border border-black p-2">{businessProfile.bankDetails.bankName}</td>
                            <td className="text-blue-800 border border-black p-2">Branch: {businessProfile.bankDetails.branch}</td>
                          </tr>
                          <tr>
                            <td className="font-bold border border-black p-2">A/c: {businessProfile.bankDetails.accountNo}</td>
                            <td colSpan={2} className="font-bold border border-black p-2">IFSC: {businessProfile.bankDetails.ifscCode}</td>
                          </tr>
                        </tbody>
                      </table>
                      <div className="flex justify-between items-end p-4 pt-8">
                        <div className="text-[10px] font-bold">For, {businessProfile.companyName}</div>
                        <div className="text-[10px] font-bold">Authorized Signatory</div>
                      </div>
                    </div>
                  )}
                </div>
                <div className="qt-jurisdiction text-center font-bold text-[8pt] uppercase mt-2">(Subject to {businessProfile.city.toUpperCase()} Jurisdiction)</div>
              </div>
            );
          })}
        </div>
      </main>
      <div className="mobile-view-switcher no-print lg:hidden">
        <button 
          onClick={() => setMobileTab('edit')}
          className={`flex-1 py-3 font-black text-[10px] uppercase tracking-widest transition-all ${mobileTab === 'edit' ? 'bg-slate-900 text-white' : 'bg-white text-slate-400'}`}
        >
          <div className="flex flex-col items-center gap-1">
            <Icons.Edit size={16} />
            Editor
          </div>
        </button>
        <button 
          onClick={() => setMobileTab('preview')}
          className={`flex-1 py-3 font-black text-[10px] uppercase tracking-widest transition-all ${mobileTab === 'preview' ? 'bg-blue-600 text-white' : 'bg-white text-slate-400'}`}
        >
          <div className="flex flex-col items-center gap-1">
            <Icons.Search size={16} />
            Preview
          </div>
        </button>
      </div>

      {/* --- MOBILE FLOATING ACTION BAR --- */}
      {mobileTab === 'preview' && (
        <div className="mobile-action-bar no-print lg:hidden animate-in slide-in-from-bottom-4 duration-300">
          
          {/* Zoom Controls Row */}
          <div className="flex justify-center items-center gap-6 bg-white/90 backdrop-blur-md py-2 px-6 rounded-full self-center shadow-lg border border-slate-100 mb-3">
              <button onClick={handleZoomOut} className="p-1 text-slate-400 active:text-blue-600">
                <Icons.Minus size={20} />
              </button>
              <span className="text-[10px] font-black text-slate-700 w-10 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button onClick={handleZoomIn} className="p-1 text-slate-400 active:text-blue-600">
                <Icons.Plus size={20} />
              </button>
          </div>

          {/* Main Action Buttons Row */}
          <div className="flex gap-2 w-full">
              <button onClick={handleFinalSave} className="flex-1 flex items-center justify-center gap-2 bg-indigo-600 text-white py-3.5 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl">
                <Icons.Save size={16} /> Save Quote
              </button>
              
              <button onClick={handlePrint} className="w-14 flex items-center justify-center bg-slate-900 text-white py-3.5 rounded-2xl shadow-xl">
                <Icons.FileText size={18} />
              </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default QuotationForm;
