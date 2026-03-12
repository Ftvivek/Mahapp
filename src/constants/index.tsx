import { 
  Search, Plus, LayoutDashboard, FileText, 
  FileSpreadsheet, Users, Package,
  UserCircle, Settings, X, Trash, File, Phone, History, Save,
  ChevronLeft, ChevronRight, MoreVertical, Share2, Edit, Minus,  // Added Edit and MoreVertical here
} from 'lucide-react';
import type { Product, Party, Invoice, BusinessProfile } from '../types';

export const Icons = {
  Search,
  Plus,
  Minus,
  Dashboard: LayoutDashboard,
  Invoices: FileText,      // Used for navigation
  Quotations: FileSpreadsheet,
  Parties: Users,          // Used for navigation
  Inventory: Package,
  Profile: UserCircle,
  Settings,                // Used for Configure/Settings
  Close: X,
  Trash,
  Edit,                    // Added for Edit actions
  MoreVertical, 
  History,           // Added for action menus
  InvoiceIcon: File,
  Share: Share2,
  
  // Specific icons for Parties/UI
  Phone,
  FileText,
  Users,
  Save,
  
  // Added for pagination or navigation
  ChevronLeft,
  ChevronRight
};

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: '1',
    name: 'Wireless Mouse',
    sku: 'ACC-001',
    category: 'Accessories',
    price: 850,
    stock: 45,
    minStock: 10,
    description: 'Ergonomic wireless mouse',
    itemType: 'Product',
    taxRate: 'GST@18%'
  }
];

export const INITIAL_PARTIES: Party[] = [
  {
    id: '1',
    name: 'Demo Client Corp',
    type: 'Customer',
    phone: '9876543210',
    email: 'contact@demo.com',
    address: '123 Business Park, Mumbai',
    balance: 0,
    gstin: '27AABCU9603R1ZN',
    state: 'Maharashtra',
    isShippingAddressEnabled: false
  }
];

export const INITIAL_INVOICES: Invoice[] = [];

// Set defaults to empty strings so the form starts empty
export const DEFAULT_PROFILE: BusinessProfile = {
  companyName: '',
  tagline: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  phone: '',
  email: '',
  gstin: '',
  pan: '',
  bankDetails: {
    bankName: '',
    accountNo: '',
    ifscCode: '',
    branch: ''
  }
};