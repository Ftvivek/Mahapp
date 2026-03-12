export type ViewState = 'dashboard' | 'invoices' | 'quotations' | 'parties' | 'inventory' | 'create-invoice' | 'create-quotation' | 'profile' | 'login';

export interface Product {
  id: string; name: string; sku: string; category: string; price: number; stock: number; minStock: number; description: string; itemType: 'Product' | 'Service'; hsn?: string; unit?: string; itemCode?: string; purchasePrice?: number; taxRate?: string; openingQuantity?: number; atPrice?: number; asOfDate?: string; location?: string;
}

export interface Party {
  id: string; name: string; customerName?: string; type: 'Customer' | 'Vendor'; phone: string; email: string; address: string; billingAddress?: string; shippingAddress?: string; isShippingAddressEnabled?: boolean; balance: number; gstin?: string; gstType?: string; state?: string;
}

export interface InvoiceItem {
  productId: string; name: string; quantity: number; rate: number; amount: number; hsn?: string; taxRate?: number;
}

export interface InvoicePartyInfo {
  name: string; address: string; gstin: string; stateCode: string; contactNumber: string; contactPerson: string; email: string;
}

export interface BankDetails {
  bankName: string; accountNo: string; ifscCode: string; branch: string;
}

export interface InvoiceMetadata {
  invoiceNumber: string; date: string; gstin: string; pan: string; deliveryPayment: string; workOrderNumber: string; workOrderDate: string; reference: string; paymentTerm: string; transporter: string; freight?: number;
}

export interface Invoice {
  id: string; invoiceNumber: string; date: string; partyId: string; partyName: string; items: InvoiceItem[]; subtotal: number; tax: number; amount: number; roundingOff: number; status: 'Paid' | 'Pending' | 'Overdue'; pdfUrl?: string; metadata: InvoiceMetadata; billedTo: InvoicePartyInfo; shippedTo: InvoicePartyInfo; bankDetails: BankDetails; terms: string[]; amountPaid: number;
  balanceDue: number; dueDate?: string;
}

export interface Quotation {
  id: string; quotationNumber: string; offerDate: string; reference: string; partyId: string; partyName: string; kindAttention: string; items: InvoiceItem[]; subtotal: number; packagingForwarding: number; pdfUrl?: string; tax: number; total: number; roundingOff: number; billedTo: InvoicePartyInfo; bankDetails: BankDetails; terms: string[]; message: string; isPerformaInvoice?: boolean; balanceDue?: number; dueDate?: string;
}

export interface BusinessProfile {
  companyName: string; tagline: string; address: string; city: string; state: string; pincode: string; phone: string; email: string; gstin: string; pan: string; cin?: string; logo?: string; bankDetails: BankDetails;
}

export interface Category {
  id: string;
  name: string;
}