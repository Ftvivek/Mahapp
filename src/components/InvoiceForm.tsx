import React, { useState, useMemo, useEffect } from 'react';
import html2pdf from 'html2pdf.js';
import type { Party, Product, Invoice, InvoiceItem, InvoiceMetadata, InvoicePartyInfo, BusinessProfile } from '../types';
import { Icons } from '../constants';
import './InvoiceForm.css';
import { API_URL } from '../config';

interface InvoiceFormProps {
  parties: Party[];
  products: Product[];
  businessProfile: BusinessProfile;
  onSubmit: (invoice: Invoice) => void;
  onCancel: () => void;
  initialInvoice?: Invoice | null;
}

const InvoiceForm: React.FC<InvoiceFormProps> = ({ parties, products, businessProfile, onSubmit, onCancel, initialInvoice }) => {
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [selectedPartyId, setSelectedPartyId] = useState(initialInvoice?.partyId || '');
  const [zoom, setZoom] = useState(0.97);
  const [isSaving, setIsSaving] = useState(false);
  const [freight, setFreight] = useState<number>(initialInvoice?.metadata?.freight || 0);

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.1, 1.1));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.1, 0.3));

  // Metadata State 
  const [metadata, setMetadata] = useState<InvoiceMetadata>(initialInvoice?.metadata || {
    invoiceNumber: `MESPL/INV/2025-26/${Math.floor(Date.now() / 1000).toString().slice(-4)}`,
    date: new Date().toISOString().split('T')[0],
    gstin: businessProfile?.gstin || '',
    pan: businessProfile?.pan || "AAOCM1317M",
    deliveryPayment: "NA",
    workOrderNumber: "NA",
    workOrderDate: "",
    reference: "NA",
    paymentTerm: "As agreed",
    transporter: "NA"
  });

  // Terms & Conditions
  const [terms, setTerms] = useState<string[]>(initialInvoice?.terms || [
    "1) Goods once sold will not be taken back or exchanged.",
    "2) Interest will be charged @ 16% P. A. on overdue unpaid bills."
  ]);

  // Items State
  const [items, setItems] = useState<InvoiceItem[]>(initialInvoice?.items || [
    { productId: '', name: '', quantity: 1, rate: 0, amount: 0, hsn: '', taxRate: 18 }
  ]);

  // Recipient State
  const [billedTo, setBilledTo] = useState<InvoicePartyInfo>(initialInvoice?.billedTo || {
    name: '', address: '', gstin: '', stateCode: '', contactNumber: '', contactPerson: '', email: ''
  });

  useEffect(() => {
    if (selectedPartyId) {
      const p = parties.find(x => x.id === selectedPartyId);
      if (p) {
        setBilledTo({
          name: p.name,
          address: p.billingAddress || p.address,
          gstin: p.gstin || '',
          stateCode: p.state ? `27 (${p.state})` : '27 (Maharashtra)',
          contactNumber: p.phone || '',
          email: p.email || '',
          contactPerson: p.customerName || p.name
        });
      }
    }
  }, [selectedPartyId, parties]);

  // Basic Calculations
  const calculations = useMemo(() => {
    const itemSubtotal = items.reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
    const taxableValue = itemSubtotal + Number(freight);
    const cgst = taxableValue * 0.09;
    const sgst = taxableValue * 0.09;
    const rawTotal = taxableValue + cgst + sgst;
    const total = Math.round(rawTotal);
    const roundingOff = total - rawTotal;
    return { itemSubtotal, taxableValue, cgst, sgst, total, roundingOff };
  }, [items, freight]);

  // HSN Summary
  const hsnSummary = useMemo(() => {
    const groups: Record<string, { taxableValue: number; cgstAmt: number; sgstAmt: number }> = {};
    items.forEach(item => {
      const code = item.hsn || '---';
      if (!groups[code]) groups[code] = { taxableValue: 0, cgstAmt: 0, sgstAmt: 0 };
      const amt = Number(item.amount || 0);
      groups[code].taxableValue += amt;
      groups[code].cgstAmt += (amt * 0.09);
      groups[code].sgstAmt += (amt * 0.09);
    });
    return Object.entries(groups).map(([hsn, data]) => ({ hsn, ...data }));
  }, [items]);

  // --- 1. DYNAMIC BLOCK-BASED PAGINATION ---
  const pages = useMemo(() => {
    if (items.length === 0) return [];

    const A4_LIMIT = 1060;        
    const HEADER_HEIGHT = 540;     
    const MINI_HEADER = 60;        
    const ROW_HEIGHT = 32;         
    const TOTALS_HEIGHT = 60;     
    const WORDS_HEIGHT = 15;       
    const HSN_BASE = 20;           
    const HSN_ROW = 25;            
    const SIGNATURE_HEIGHT = 160;  

    const hsnTableHeight = HSN_BASE + (hsnSummary.length * HSN_ROW);

    let result: { 
      items: InvoiceItem[]; 
      showTotals: boolean; 
      showWords: boolean; 
      showHSN: boolean; 
      showSignature: boolean;
      isFirst: boolean;
    }[] = [];

    let itemsToProcess = [...items];
    let currentHeight = HEADER_HEIGHT;
    
    const createNewPage = (isFirstPage: boolean) => ({
      items: [] as InvoiceItem[], showTotals: false, showWords: false, showHSN: false, showSignature: false, isFirst: isFirstPage
    });

    let currentPage = createNewPage(true);

    // 1. Items
    while (itemsToProcess.length > 0) {
      if (currentHeight + ROW_HEIGHT <= A4_LIMIT - 50) {
        currentPage.items.push(itemsToProcess.shift()!);
        currentHeight += ROW_HEIGHT;
      } else {
        result.push(currentPage);
        currentPage = createNewPage(false);
        currentHeight = MINI_HEADER;
      }
    }

    // 2. Totals Table
    if (currentHeight + TOTALS_HEIGHT <= A4_LIMIT - 40) {
      currentPage.showTotals = true;
      currentHeight += TOTALS_HEIGHT;
    } else {
      result.push(currentPage);
      currentPage = createNewPage(false);
      currentPage.showTotals = true;
      currentHeight = MINI_HEADER + TOTALS_HEIGHT;
    }

    // 3. Words Bar
    if (currentHeight + WORDS_HEIGHT <= A4_LIMIT - 30) {
      currentPage.showWords = true;
      currentHeight += WORDS_HEIGHT;
    } else {
      result.push(currentPage);
      currentPage = createNewPage(false);
      currentPage.showWords = true;
      currentHeight = MINI_HEADER + WORDS_HEIGHT;
    }

    // 4. HSN Summary
    if (currentHeight + hsnTableHeight <= A4_LIMIT - 30) {
      currentPage.showHSN = true;
      currentHeight += hsnTableHeight;
    } else {
      result.push(currentPage);
      currentPage = createNewPage(false);
      currentPage.showHSN = true;
      currentHeight = MINI_HEADER + hsnTableHeight;
    }

    // 5. Signature Block
    if (currentHeight + SIGNATURE_HEIGHT <= A4_LIMIT) {
      currentPage.showSignature = true;
    } else {
      result.push(currentPage);
      currentPage = createNewPage(false);
      currentPage.showSignature = true;
    }

    result.push(currentPage);
    return result;
  }, [items, hsnSummary, freight, businessProfile]);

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
    const n = Math.floor(num);
    return n === 0 ? 'Zero Only' : makeWords(n) + 'Only';
  };
  


  const generatePdfBlob = async () => {
    const element = document.getElementById('invoice-capture-area');
    if (!element) return null;

    // 1. Create a clean clone for PDF generation
    const clone = element.cloneNode(true) as HTMLElement;
    clone.style.transform = 'none';
    clone.style.width = '210mm';
    clone.style.height = 'auto';
    clone.style.margin = '0';
    clone.style.padding = '0';
    clone.style.overflow = 'visible';

    const clonedPages = clone.querySelectorAll('.invoice-paper');
    clonedPages.forEach((p) => {
      (p as HTMLElement).style.transform = 'none';
      (p as HTMLElement).style.marginBottom = '0';
      (p as HTMLElement).style.boxShadow = 'none';
    });

    // 2. Fix Images/Logo for S3 CORS
    const originalImages = element.querySelectorAll('img');
    const clonedImages = clone.querySelectorAll('img');
    await Promise.all(Array.from(clonedImages).map((img, i) => {
      return new Promise((resolve) => {
        const src = originalImages[i]?.src;
        if (!src) return resolve(true);
        img.crossOrigin = "Anonymous";
        img.src = `${src}${src.includes('?') ? '&' : '?'}t=${Date.now()}`;
        img.onload = resolve;
        img.onerror = resolve;
      });
    }));

    const opt = {
      margin: 0,
      filename: `${metadata.invoiceNumber}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 3, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    // 3. Generate the Blob
    return await (html2pdf() as any).from(clone).set(opt).outputPdf('datauristring');
  };

  const handleFinalSave = async () => {
    if (!selectedPartyId) return alert("Please select a customer first.");
    
    setIsSaving(true);
    try {
      const pdfDataUri = await generatePdfBlob();
      if (!pdfDataUri) throw new Error("PDF generation failed");

      const base64Content = pdfDataUri.split(',')[1];
      
      const res = await fetch(`${API_URL}/api/save-invoice`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json', 
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}` 
        },
        body: JSON.stringify({
          invoiceNumber: metadata.invoiceNumber,
          date: metadata.date,
          partyName: billedTo.name,
          amount: calculations.total,
          pdfBlob: base64Content,
          items: items, 
          metadata: { 
            workOrderNumber: metadata.workOrderNumber,
            transporter: metadata.transporter,
            freight: Number(freight || 0),
            reference: metadata.reference
          },
          terms
        })
      });

      if (res.ok) {
        const savedInvoice = await res.json();
        alert("Invoice saved successfully!");
        onSubmit(savedInvoice);
      } else {
        alert("Server error while saving.");
      }
    } catch (err) {
      console.error("Save Error:", err);
      alert("Failed to save invoice.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleShareWhatsApp = async () => {
    if (!selectedPartyId || !billedTo.contactNumber) return alert("Select customer with phone number.");
    setIsSaving(true);
    try {
        const element = document.getElementById('invoice-capture-area');
        if (!element) return;
        const clone = element.cloneNode(true) as HTMLElement;
        clone.style.transform = 'none';
        clone.style.width = '210mm';
        
        const clonedPages = clone.querySelectorAll('.invoice-paper');
        clonedPages.forEach((p) => { (p as HTMLElement).style.transform = 'none'; (p as HTMLElement).style.boxShadow = 'none'; });

        const opt = { margin: 0, filename: `${metadata.invoiceNumber}.pdf`, image: { type: 'jpeg', quality: 0.98 }, html2canvas: { scale: 3, useCORS: true }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' } };
        const pdfDataUri = await (html2pdf() as any).from(clone).set(opt).outputPdf('datauristring');
        
        const res = await fetch(`${API_URL}/api/save-invoice`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('auth_token')}` },
          body: JSON.stringify({
            invoiceNumber: metadata.invoiceNumber, date: metadata.date,
            partyName: billedTo.name, amount: calculations.total,
            pdfBlob: pdfDataUri.split(',')[1], items, metadata: { ...metadata, freight }, terms
          })
        });

        if (res.ok) {
          const saved = await res.json();
          const phoneNumber = billedTo.contactNumber.replace(/[^0-9]/g, '');
          const message = `*Tax Invoice from ${businessProfile.companyName}*%0A%0A` +
                          `Hello ${billedTo.contactPerson || billedTo.name},%0A` +
                          `Invoice *${metadata.invoiceNumber}* for *₹${calculations.total.toLocaleString()}*.%0A%0A` +
                          `View PDF:%0A${saved.pdfUrl}`;
          window.open(`https://wa.me/${phoneNumber}?text=${message}`, '_blank');
          onSubmit(saved);
        }
    } catch (err) { alert("WhatsApp share failed."); } finally { setIsSaving(false); }
  };

  const handlePrint = () => {
    const originalContent = document.getElementById('invoice-capture-area');
    if (!originalContent) return;
    const clone = originalContent.cloneNode(true) as HTMLElement;
    clone.style.transform = 'none'; clone.style.padding = '0'; clone.style.margin = '0';
    const pgs = clone.querySelectorAll('.invoice-paper');
    pgs.forEach((p) => { 
        (p as HTMLElement).style.transform = 'none'; 
        (p as HTMLElement).style.boxShadow = 'none'; 
        (p as HTMLElement).style.pageBreakAfter = 'always'; 
    });
    const printContainer = document.createElement('div');
    printContainer.id = 'print-magic-container'; 
    printContainer.appendChild(clone);
    document.body.appendChild(printContainer);
    window.print();
    document.body.removeChild(printContainer);
  };

  const updateItem = (index: number, field: keyof InvoiceItem, value: any) => {
    const newItems = [...items];
    const item = { ...newItems[index] };
    if (field === 'productId') {
      const prod = products.find(p => p.id === value);
      if (prod) { item.productId = prod.id; item.name = prod.name; item.rate = prod.price; item.hsn = prod.hsn || ''; }
    } else { (item as any)[field] = value; }
    item.amount = (Number(item.quantity) || 0) * (Number(item.rate) || 0);
    newItems[index] = item;
    setItems(newItems);
  };

  return (
    <div className="invoice-wrapper">
      <aside className={`editor-pane no-print custom-scrollbar ${mobileTab === 'edit' ? 'mobile-active' : 'mobile-hidden'}`}>
        <div className="editor-header">
          <div className="editor-title"><h2>Invoice Editor</h2><p>MAHACON SUITE V3</p></div>
          <button onClick={onCancel} className="text-slate-400 hover:text-red-500"><Icons.Close size={20} /></button>
        </div>
        <div className="editor-scroll">
          <div className="config-group">
            <label className="section-label">1. Customer Selection</label>
            <select className="form-select" value={selectedPartyId} onChange={(e) => setSelectedPartyId(e.target.value)}>
              <option value="">-- Select Party --</option>
              {parties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="config-group">
            <label className="section-label">2. Invoice & Logistics</label>
            <div className="grid grid-cols-2 gap-2">
              <div className="form-group"><label>Inv #</label><input className="form-input" value={metadata.invoiceNumber} onChange={e => setMetadata({...metadata, invoiceNumber: e.target.value})} /></div>
              <div className="form-group"><label>Date</label><input type="date" className="form-input" value={metadata.date} onChange={e => setMetadata({...metadata, date: e.target.value})} /></div>
              <div className="form-group"><label>W.O. No</label><input className="form-input" value={metadata.workOrderNumber} onChange={e => setMetadata({...metadata, workOrderNumber: e.target.value})} /></div>
              <div className="form-group"><label>Transporter</label><input className="form-input" value={metadata.transporter} onChange={e => setMetadata({...metadata, transporter: e.target.value})} /></div>
              <div className="form-group"><label>Payment Term</label><input className="form-input" value={metadata.paymentTerm} onChange={e => setMetadata({...metadata, paymentTerm: e.target.value})} /></div>
              <div className="form-group"><label>Reference</label><input className="form-input" value={metadata.reference} onChange={e => setMetadata({...metadata, reference: e.target.value})} /></div>
              <div className="form-group"><label>Freight Charges (₹)</label><input type="number" className="form-input" value={freight} onChange={e => setFreight(Number(e.target.value))} /></div>
            </div>
          </div>
          <div className="config-group">
            <div className="flex justify-between items-center"><label className="section-label">3. Items</label><button onClick={() => setItems([...items, {productId:'', name:'', quantity:1, rate:0, amount:0, hsn:'', taxRate:18}])} className="text-blue-600 text-[10px] font-black uppercase">+ Add Item</button></div>
            {items.map((it, idx) => (
              <div key={idx} className="bg-slate-50 p-2 rounded border mb-2 relative">
                <button onClick={() => setItems(items.filter((_,i) => i !== idx))} className="absolute top-1 right-1 text-red-500"><Icons.Close size={12}/></button>
                <select className="form-select mb-1 text-xs" value={it.productId} onChange={e => updateItem(idx, 'productId', e.target.value)}>
                  <option value="">-- Product --</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-1">
                  <input type="number" className="form-input text-xs" placeholder="Qty" value={it.quantity} onChange={e => updateItem(idx, 'quantity', e.target.value)} />
                  <input type="number" className="form-input text-xs" placeholder="Rate" value={it.rate} onChange={e => updateItem(idx, 'rate', e.target.value)} />
                </div>
              </div>
            ))}
          </div>
          <div className="config-group">
            <label className="section-label">4. Terms</label>
            <textarea className="form-input text-xs" rows={4} value={terms.join('\n')} onChange={e => setTerms(e.target.value.split('\n'))} />
          </div>
          <button onClick={handleFinalSave} disabled={isSaving} className="w-full bg-slate-900 text-white py-3 rounded-lg font-black uppercase shadow-xl mt-4">
            {isSaving ? 'Processing...' : 'Save & Finalize'}
          </button>
        </div>
      </aside>

      <main className={`preview-pane ${mobileTab === 'preview' ? 'mobile-active' : 'mobile-hidden'}`}>
        <div className="preview-toolbar no-print">
          <div className="flex items-center gap-4">
            <Icons.Search size={14} className="text-slate-400" />
            <input type="range" min="0.5" max="1.1" step="0.1" value={zoom} onChange={e => setZoom(parseFloat(e.target.value))} className="w-24" />
          </div>
          <div className="flex gap-2">
            <button onClick={handleShareWhatsApp} disabled={isSaving} className="bg-green-600 text-white px-4 py-2 rounded font-bold text-xs flex items-center gap-2 hover:bg-green-700 transition-all">
              <Icons.Share size={14}/> SHARE
            </button>
            <button onClick={handleFinalSave} disabled={isSaving} className="bg-blue-600 text-white px-4 py-2 rounded font-bold text-xs flex items-center gap-2 hover:bg-blue-700 transition-all">
              <Icons.Save size={14}/> {isSaving ? 'SAVING...' : 'SAVE'}
            </button>
            <button onClick={handlePrint} className="bg-slate-900 text-white px-4 py-2 rounded font-bold text-xs flex items-center gap-2">
              <Icons.FileText size={14}/> PRINT A4
            </button>
          </div>
        </div>
        
        {/* --- 2. MULTI-PAGE PREVIEW AREA --- */}
        <div className="preview-area custom-scrollbar" id="invoice-capture-area">
          {pages.map((page, pageIndex) => {
            let serialOffset = pages.slice(0, pageIndex).reduce((sum, p) => sum + p.items.length, 0);

            return (
              <div key={pageIndex} className="invoice-paper" style={{ transform: `scale(${zoom})`, transformOrigin: 'top center', marginBottom: '20px' }}>
                <div className="inv-outer-border">
                  
                  {/* HEADER (Page 1 Only) */}
                  {page.isFirst ? (
                    <>
                      <div className="inv-header-row">
                        <div className="inv-logo-box">{businessProfile?.logo && <img src={businessProfile.logo} alt="logo" />}</div>
                        <div className="inv-company-details">
                          <h1>{businessProfile?.companyName}</h1>
                          <p>Regd.Office: {businessProfile?.address}, {businessProfile?.city}, {businessProfile?.state}-{businessProfile?.pincode}</p>
                          <p>CIN: {businessProfile?.cin} | GST: {businessProfile?.gstin}</p>
                          <p>Email: {businessProfile?.email}</p>
                        </div>
                      </div>
                      <div className="inv-title-banner">TAX INVOICE</div>
                      
                      <table className="inv-table">
                        <tbody>
                          <tr>
                            <td style={{ width: '50%' }}>
                              <div><span className="label-col">Invoice Number</span><span className="colon">:</span><span className="inv-value font-bold">{metadata.invoiceNumber}</span></div>
                              <div><span className="label-col">Invoice Date</span><span className="colon">:</span><span className="inv-value">{metadata.date.split('-').reverse().join('.')}</span></div>
                              <div><span className="label-col">GSTIN Number</span><span className="colon">:</span><span className="inv-value">{businessProfile?.gstin}</span></div>
                              <div><span className="label-col">PAN Number</span><span className="colon">:</span><span className="inv-value">{metadata.pan}</span></div>
                            </td>
                            <td style={{ width: '50%' }}>
                              <div><span className="label-col">Work Order No.</span><span className="colon">:</span><span className="inv-value">{metadata.workOrderNumber}</span></div>
                              <div><span className="label-col">Payment Term</span><span className="colon">:</span><span className="inv-value">{metadata.paymentTerm}</span></div>
                              <div><span className="label-col">Transporter</span><span className="colon">:</span><span className="inv-value">{metadata.transporter}</span></div>
                              <div><span className="label-col">Reference</span><span className="colon">:</span><span className="inv-value">{metadata.reference}</span></div>
                            </td>
                          </tr>
                          <tr>
                            <td style={{ verticalAlign: 'top' }}>
                              <div style={{ fontWeight: 'bold', textDecoration: 'underline', marginBottom: '4px' }}>Name & Address of Recipient</div>
                              <div style={{ fontWeight: 'bold', marginBottom: '2px' }}>M/s. {billedTo.name}</div>
                              <div style={{ marginBottom: '8px', minHeight: '30px', fontSize: '8.5pt' }}>{billedTo.address}</div>
                              <table className="address-detail-table">
                                <tbody>
                                  <tr><td className="addr-label">Buyer's GSTIN</td><td className="addr-colon">:</td><td><b>{billedTo.gstin}</b></td></tr>
                                  <tr><td className="addr-label">State Code</td><td className="addr-colon">:</td><td>{billedTo.stateCode}</td></tr>
                                  <tr><td className="addr-label">Contact Person</td><td className="addr-colon">:</td><td>{billedTo.contactPerson}</td></tr>
                                </tbody>
                              </table>
                            </td>
                            <td style={{ verticalAlign: 'top' }}>
                              <div style={{ fontWeight: 'bold', textDecoration: 'underline', marginBottom: '4px' }}>Name & Address of Consignee</div>
                              <div style={{ fontWeight: 'bold', marginBottom: '2px' }}>M/s. {billedTo.name}</div>
                              <div style={{ marginBottom: '8px', minHeight: '30px', fontSize: '8.5pt' }}>{billedTo.address}</div>
                              <table className="address-detail-table">
                                <tbody>
                                  <tr><td className="addr-label">Buyer's GSTIN</td><td className="addr-colon">:</td><td><b>{billedTo.gstin}</b></td></tr>
                                  <tr><td className="addr-label">State Code</td><td className="addr-colon">:</td><td>{billedTo.stateCode}</td></tr>
                                  <tr><td className="addr-label">Contact Number</td><td className="addr-colon">:</td><td>{billedTo.contactNumber}</td></tr>
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </>
                  ) : (
                    <div className="p-2 border-b border-black text-center bg-slate-50">
                       <span className="text-[10px] font-bold uppercase tracking-widest">{businessProfile.companyName} - Invoice Continued (Page {pageIndex + 1})</span>
                    </div>
                  )}

                  {/* ITEMS TABLE SECTION */}
                  {(page.items.length > 0 || page.showTotals) && (
                    <table className="inv-table item-table">
                      <thead>
                        <tr>
                          <th style={{ width: '40px' }}>Sr.</th>
                          <th>Item Description</th>
                          <th style={{ width: '80px' }}>HSN/SAC</th>
                          <th style={{ width: '60px' }}>Qty</th>
                          <th style={{ width: '80px' }}>Rate</th>
                          <th style={{ width: '100px' }}>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map((it, i) => (
                          <tr key={i} style={{ height: '32px' }}>
                            <td className="text-center">{serialOffset + i + 1}</td>
                            <td><b>{it.name}</b></td>
                            <td className="text-center">{it.hsn}</td>
                            <td className="text-center">{it.quantity}</td>
                            <td className="text-center">{Number(it.rate).toFixed(2)}</td>
                            <td className="text-right"><b>{Number(it.amount).toFixed(2)}</b></td>
                          </tr>
                        ))}

                        {page.showTotals && (
                          <>
                            {freight > 0 && (
                              <tr>
                                <td colSpan={3} className="border-r-0"></td>
                                <td colSpan={2} className="text-right border-l-0">Freight Charges</td>
                                <td className="text-right">{Number(freight).toFixed(2)}</td>
                              </tr>
                            )}
                            <tr>
                              <td colSpan={3} className="border-r-0"></td>
                              <td colSpan={2} className="text-right border-l-0">CGST @ 9%</td>
                              <td className="text-right">{calculations.cgst.toFixed(2)}</td>
                            </tr>
                            <tr>
                              <td colSpan={3} className="border-r-0"></td>
                              <td colSpan={2} className="text-right border-l-0">SGST @ 9%</td>
                              <td className="text-right">{calculations.sgst.toFixed(2)}</td>
                            </tr>
                            <tr className="bg-slate-50 font-bold">
                              <td colSpan={3} className="border-r-0"></td>
                              <td colSpan={2} className="text-right border-l-0">Total</td>
                              <td className="text-right">{calculations.total.toFixed(2)}</td>
                            </tr>
                          </>
                        )}
                      </tbody>
                    </table>
                  )}

                  {/* WORDS BLOCK */}
                  {page.showWords && (
                    <div className="inv-words-bar">Amount in Words: INR {numberToWords(calculations.total)}</div>
                  )}

                  {/* HSN BLOCK */}
                  {page.showHSN && (
                    <table className="inv-table summary-table" style={{ borderTop: page.showWords ? 'none' : '1px solid black' }}>
                      <thead>
                        <tr>
                          <th rowSpan={2}>HSN/SAC</th><th rowSpan={2}>Taxable Value</th>
                          <th colSpan={2}>CGST</th><th colSpan={2}>SGST</th>
                          <th rowSpan={2}>Total Tax</th>
                        </tr>
                        <tr><th>Rate</th><th>Amt</th><th>Rate</th><th>Amt</th></tr>
                      </thead>
                      <tbody>
                        {hsnSummary.map((h, i) => (
                          <tr key={i}>
                            <td className="text-center">{h.hsn}</td>
                            <td className="text-right">{h.taxableValue.toFixed(2)}</td>
                            <td className="text-center">9%</td><td className="text-right">{h.cgstAmt.toFixed(2)}</td>
                            <td className="text-center">9%</td><td className="text-right">{h.sgstAmt.toFixed(2)}</td>
                            <td className="text-right font-bold">{(h.cgstAmt + h.sgstAmt).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  {/* SIGNATURE BLOCK */}
                  {page.showSignature && (
                    <div className="inv-footer-grid" style={{ borderTop: (page.showHSN || page.showWords) ? 'none' : '1px solid black' }}>
                      <div className="inv-footer-left">
                        <div className="font-bold underline">Terms:</div>
                        {terms.map((line, idx) => line && <div key={idx} className="text-[8pt]">{line}</div>)}
                      </div>
                      <div className="inv-footer-right">
                        <div className="font-bold">Bank: {businessProfile?.bankDetails?.bankName}</div>
                        <div className="text-[8pt]">A/c: {businessProfile?.bankDetails?.accountNo}</div>
                        <div className="text-[8pt]">IFSC: {businessProfile?.bankDetails?.ifscCode}</div>
                        <div className="inv-signature-block">
                          For, {businessProfile?.companyName}<br/><br/><br/>
                          Authorised Signatory
                        </div>
                      </div>
                    </div>
                  )}
                  
                  <div className="flex-grow"></div>
                  {!page.showSignature && (
                     <div className="p-2 text-center italic text-slate-400 text-[9px]">Continued...</div>
                  )}
                </div>
                <div className="inv-jurisdiction text-center text-[8px] uppercase mt-1">(Subject to {businessProfile?.city?.toUpperCase()} Jurisdiction)</div>
              </div>
            );
          })}
        </div>
      </main>

      {/* Mobile Switcher & Actions */}
      <div className="mobile-view-switcher no-print lg:hidden">
        <button onClick={() => setMobileTab('edit')} className={`flex-1 py-3 font-black text-[10px] uppercase transition-all ${mobileTab === 'edit' ? 'bg-slate-900 text-white' : 'bg-white text-slate-400'}`}>
          <div className="flex flex-col items-center gap-1"><Icons.Edit size={16} />Editor</div>
        </button>
        <button onClick={() => setMobileTab('preview')} className={`flex-1 py-3 font-black text-[10px] uppercase transition-all ${mobileTab === 'preview' ? 'bg-blue-600 text-white' : 'bg-white text-slate-400'}`}>
          <div className="flex flex-col items-center gap-1"><Icons.Search size={16} />Preview</div>
        </button>
      </div>

      {mobileTab === 'preview' && (
        <div className="mobile-action-bar no-print lg:hidden">
          <div className="flex justify-center items-center gap-6 bg-white/90 backdrop-blur-md py-2 px-6 rounded-full self-center shadow-lg border mb-3">
              <button onClick={handleZoomOut} className="p-1 text-slate-400"><Icons.Minus size={20} /></button>
              <span className="text-[10px] font-black text-slate-700 w-10 text-center">{Math.round(zoom * 100)}%</span>
              <button onClick={handleZoomIn} className="p-1 text-slate-400"><Icons.Plus size={20} /></button>
          </div>
          <div className="flex gap-2 w-full">
              <button onClick={handleShareWhatsApp} className="flex-1 flex items-center justify-center gap-2 bg-green-600 text-white py-3.5 rounded-2xl font-black text-[10px] uppercase shadow-xl">
                <Icons.Share size={16} /> Share
              </button>
              <button onClick={handleFinalSave} className="flex-1 flex items-center justify-center gap-2 bg-blue-600 text-white py-3.5 rounded-2xl font-black text-[10px] uppercase shadow-xl">
                <Icons.Save size={16} /> Save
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

export default InvoiceForm;