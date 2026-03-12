import React, { useState, useEffect } from 'react';
import type { Product, Category } from '../types';
import { Icons } from '../constants';
import './Inventory.css';
import { API_URL } from '../config';

interface InventoryProps {
  products: Product[];
  onUpdate: React.Dispatch<React.SetStateAction<Product[]>>;
}

const InventoryView: React.FC<InventoryProps> = ({ products, onUpdate }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [activeTab, setActiveTab] = useState<'Pricing' | 'Stock'>('Pricing');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  
  // Category State
  const [categories, setCategories] = useState<Category[]>([]);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const [newProd, setNewProd] = useState<Partial<Product>>({
    itemType: 'Product',
    taxRate: 'None',
    asOfDate: new Date().toISOString().split('T')[0] // Default to today YYYY-MM-DD
  });

  // 1. Fetch Data on Load
  useEffect(() => {
    fetchInventory();
    fetchCategories();
  }, []);

  const fetchInventory = async () => {
    const token = localStorage.getItem('auth_token');
    if(!token) return;
    
    try {
      const res = await fetch(`${API_URL}/api/inventory`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if(res.ok) {
        const data = await res.json();
        onUpdate(data);
      }
    } catch(err) {
      console.error("Fetch Inventory Error:", err);
    }
  };

  const fetchCategories = async () => {
    const token = localStorage.getItem('auth_token');
    if(!token) return;
    try {
      const res = await fetch(`${API_URL}/api/categories`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if(res.ok) {
        const data = await res.json();
        setCategories(data);
      }
    } catch(err) {
      console.error("Fetch Categories Error:", err);
    }
  };

  // Helper: Create Category
  const handleCreateCategory = async () => {
    if(!newCategoryName.trim()) return;
    const token = localStorage.getItem('auth_token');
    
    try {
      const res = await fetch(`${API_URL}/api/categories`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ name: newCategoryName })
      });

      if(res.ok) {
        const savedCat = await res.json();
        setCategories(prev => [...prev, savedCat]); // Update list
        setNewProd(prev => ({ ...prev, category: savedCat.name })); // Auto-select it
        setIsAddingCategory(false);
        setNewCategoryName('');
      }
    } catch(err) {
      alert("Failed to add category");
    }
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.sku && p.sku.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (p.category && p.category.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const resetForm = () => {
    setNewProd({
      itemType: 'Product',
      taxRate: 'None',
      asOfDate: new Date().toISOString().split('T')[0]
    });
    setEditingId(null);
    setActiveTab('Pricing');
    setIsAddingCategory(false);
    setNewCategoryName('');
  };

  const handleEdit = (prod: Product) => {
    // FORMAT DATE: Convert ISO string (from DB) to YYYY-MM-DD (for Input)
    let formattedDate = '';
    if (prod.asOfDate) {
      formattedDate = new Date(prod.asOfDate).toISOString().split('T')[0];
    }

    setNewProd({ 
      ...prod,
      asOfDate: formattedDate 
    });
    
    setEditingId(prod.id);
    setIsAdding(true);
    setActiveTab('Pricing');
  };

  const handleSave = async (andNew: boolean = false) => {
    if (!newProd.name) return;
    setLoading(true);
    const token = localStorage.getItem('auth_token');

    try {
      const url = editingId 
        ? `${API_URL}/api/inventory/${editingId}`
        : '${API_URL}/api/inventory';
      
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newProd)
      });

      if(res.ok) {
        const savedProduct = await res.json();
        
        onUpdate(prev => {
          if (editingId) {
            return prev.map(p => p.id === editingId ? savedProduct : p);
          }
          return [...prev, savedProduct];
        });

        if (andNew) {
          resetForm();
        } else {
          setIsAdding(false);
          resetForm();
        }
      }
    } catch(err) {
      console.error("Failed to save product", err);
    } finally {
      setLoading(false);
    }
  };

  const deleteProduct = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if(!confirm("Are you sure you want to delete this item?")) return;

    const token = localStorage.getItem('auth_token');
    try {
      const res = await fetch(`${API_URL}/api/inventory/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if(res.ok) {
        onUpdate(prev => prev.filter(p => p.id !== id));
      }
    } catch(err) {
      console.error(err);
    }
  };

  return (
    <div className="inventory-container">
      {/* Header */}
      <div className="inventory-header">
        <div className="search-wrapper">
          <Icons.Search className="search-icon" size={20} />
          <input
            type="text"
            placeholder="Search by name, SKU or category..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>
        <button 
          onClick={() => { resetForm(); setIsAdding(true); }}
          className="btn-add"
        >
          <Icons.Plus size={20} />
          <span>Add Product</span>
        </button>
      </div>

      {/* Modal */}
      {isAdding && (
        <div className="modal-overlay">
          <div className="modal-content">
            {/* Modal Header */}
            <div className="modal-header">
              <div style={{display:'flex', alignItems:'center', gap:'1rem'}}>
                <h2>{editingId ? 'Edit Item' : 'Add Item'}</h2>
                <div style={{display:'flex', alignItems:'center', gap:'0.5rem', fontSize:'0.75rem', fontWeight:'600'}}>
                  <span style={{color: newProd.itemType === 'Product' ? '#2563eb' : '#94a3b8'}}>Prod</span>
                  <button 
                    type="button"
                    onClick={() => setNewProd({...newProd, itemType: newProd.itemType === 'Product' ? 'Service' : 'Product'})}
                    style={{
                      width:'2.5rem', height:'1.25rem', borderRadius:'99px', border:'none', cursor:'pointer', position:'relative',
                      backgroundColor: '#2563eb'
                    }}
                  >
                    <span style={{
                      position:'absolute', top:'2px', width:'1rem', height:'1rem', borderRadius:'50%', background:'white',
                      left: newProd.itemType === 'Service' ? 'calc(100% - 1.125rem)' : '2px', transition:'all 0.2s'
                    }} />
                  </button>
                  <span style={{color: newProd.itemType === 'Service' ? '#2563eb' : '#94a3b8'}}>Serv</span>
                </div>
              </div>
              <button onClick={() => { setIsAdding(false); resetForm(); }} style={{background:'none', border:'none', cursor:'pointer', color:'#94a3b8'}}>
                <Icons.Close size={24} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="modal-body custom-scrollbar">
              <div className="form-grid">
                <div className="input-field-group">
                  <label className="floating-label">Item Name *</label>
                  <input 
                    type="text"
                    placeholder="Enter Item Name"
                    className="modal-input highlight"
                    value={newProd.name || ''}
                    onChange={e => setNewProd({...newProd, name: e.target.value})}
                  />
                </div>
                <div className="input-field-group">
                  <input 
                    type="text" placeholder="Item HSN" className="modal-input"
                    value={newProd.hsn || ''} onChange={e => setNewProd({...newProd, hsn: e.target.value})}
                  />
                </div>
                <div className="input-field-group">
                  <input 
                    type="text" placeholder="Unit (e.g. Nos, Kg)" className="modal-input"
                    value={newProd.unit || ''} onChange={e => setNewProd({...newProd, unit: e.target.value})}
                  />
                </div>
                
                {/* --- CATEGORY SECTION --- */}
                <div className="input-field-group">
                  {!isAddingCategory ? (
                    <>
                      <select 
                        className="modal-input"
                        value={newProd.category || ''}
                        onChange={e => {
                          if(e.target.value === 'ADD_NEW') {
                            setIsAddingCategory(true);
                          } else {
                            setNewProd({...newProd, category: e.target.value});
                          }
                        }}
                      >
                        <option value="">Select Category</option>
                        {categories.map(cat => (
                          <option key={cat.id} value={cat.name}>{cat.name}</option>
                        ))}
                        <option value="ADD_NEW" style={{fontWeight:'bold', color:'#2563eb'}}>+ Add New Category</option>
                      </select>
                      <div onClick={() => setIsAddingCategory(true)} className="add-cat-link" style={{fontSize: '0.75rem', color: '#2563eb', cursor: 'pointer', marginTop: '4px'}}>+ Add Category</div>
                    </>
                  ) : (
                    <div className="category-add-row" style={{display: 'flex', gap: '4px'}}>
                      <input 
                        type="text" 
                        autoFocus
                        placeholder="New Category Name" 
                        className="modal-input"
                        style={{flex: 1}}
                        value={newCategoryName}
                        onChange={e => setNewCategoryName(e.target.value)}
                      />
                      <button onClick={handleCreateCategory} className="btn-save" style={{padding: '0 10px'}}>Save</button>
                      <button onClick={() => setIsAddingCategory(false)} className="btn-cancel" style={{padding: '0 10px'}}>X</button>
                    </div>
                  )}
                </div>
                {/* ------------------------ */}

                <div className="input-field-group">
                  <input 
                    type="text" placeholder="Item Code / SKU" className="modal-input"
                    value={newProd.sku || ''} onChange={e => setNewProd({...newProd, sku: e.target.value})}
                  />
                </div>
              </div>

              {/* Tabs */}
              <div className="tabs-header">
                <button 
                  onClick={() => setActiveTab('Pricing')}
                  className={`tab-btn ${activeTab === 'Pricing' ? 'active' : ''}`}
                >
                  Pricing
                </button>
                <button 
                  onClick={() => setActiveTab('Stock')}
                  className={`tab-btn ${activeTab === 'Stock' ? 'active' : ''}`}
                >
                  Stock
                </button>
              </div>

              {/* Tab Content */}
              <div className="tab-content">
                {activeTab === 'Pricing' ? (
                  <div className="sub-grid fade-in">
                    <div className="product-card" style={{padding:'1.5rem', boxShadow:'none'}}>
                      <h4 className="info-text" style={{marginBottom:'1rem'}}>Sale Price</h4>
                      <input 
                        type="number" placeholder="0.00" className="modal-input"
                        value={newProd.price || ''} onChange={e => setNewProd({...newProd, price: Number(e.target.value)})}
                      />
                    </div>
                    <div className="product-card" style={{padding:'1.5rem', boxShadow:'none'}}>
                      <h4 className="info-text" style={{marginBottom:'1rem'}}>Purchase Price</h4>
                      <input 
                        type="number" placeholder="0.00" className="modal-input"
                        value={newProd.purchasePrice || ''} onChange={e => setNewProd({...newProd, purchasePrice: Number(e.target.value)})}
                      />
                    </div>
                    <div className="product-card" style={{padding:'1.5rem', boxShadow:'none'}}>
                      <h4 className="info-text" style={{marginBottom:'1rem'}}>Tax Rate</h4>
                      <select 
                        className="modal-input"
                        value={newProd.taxRate || 'None'}
                        onChange={e => setNewProd({...newProd, taxRate: e.target.value})}
                      >
                        <option value="None">None</option>
                        <option value="GST@0%">GST@0%</option>
                        <option value="GST@5%">GST@5%</option>
                        <option value="GST@12%">GST@12%</option>
                        <option value="GST@18%">GST@18%</option>
                        <option value="GST@28%">GST@28%</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="sub-grid fade-in" style={{gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))'}}>
                    <div className="input-field-group">
                      <label className="floating-label">Current Stock</label>
                      <input 
                        type="number" className="modal-input bold"
                        value={newProd.stock || ''} onChange={e => setNewProd({...newProd, stock: Number(e.target.value)})}
                      />
                    </div>
                    <div className="input-field-group">
                      <label className="floating-label">As Of Date</label>
                      <input 
                        type="date" className="modal-input"
                        value={newProd.asOfDate || ''} onChange={e => setNewProd({...newProd, asOfDate: e.target.value})}
                      />
                    </div>
                    <div className="input-field-group">
                      <label className="floating-label" style={{color:'#dc2626'}}>Min Stock Alert</label>
                      <input 
                        type="number" className="modal-input" style={{color:'#dc2626', fontWeight:'bold'}}
                        value={newProd.minStock || ''} onChange={e => setNewProd({...newProd, minStock: Number(e.target.value)})}
                      />
                    </div>
                    <div className="input-field-group">
                      <label className="floating-label">Location</label>
                      <input 
                        type="text" className="modal-input" placeholder="Shelf / Rack"
                        value={newProd.location || ''} onChange={e => setNewProd({...newProd, location: e.target.value})}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="modal-footer">
              <button onClick={() => { setIsAdding(false); resetForm(); }} className="btn-cancel">
                Cancel
              </button>
              {!editingId && (
                <button 
                  onClick={() => handleSave(true)} disabled={!newProd.name || loading}
                  className="btn-save-secondary"
                >
                  {loading ? 'Saving...' : 'Save & New'}
                </button>
              )}
              <button 
                onClick={() => handleSave(false)} disabled={!newProd.name || loading}
                className="btn-save"
              >
                {loading ? 'Saving...' : (editingId ? 'Update' : 'Save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Grid */}
      <div className="product-grid">
        {filteredProducts.map(prod => (
          <div 
            key={prod.id} 
            onClick={() => handleEdit(prod)}
            className="product-card"
          >
            <div className="card-header">
              <div style={{flex:1, overflow:'hidden'}}>
                <h4 className="prod-title" title={prod.name}>{prod.name}</h4>
                <div className="prod-sku">{prod.sku}</div>
              </div>
              <div className="badges">
                <span className={`badge ${prod.itemType === 'Product' ? 'badge-blue' : 'badge-gray'}`}>
                  {prod.itemType}
                </span>
                <span className="badge badge-gray">{prod.category}</span>
              </div>
            </div>
            
            <div className="card-body">
              <div className="price-row">
                <div>
                  <p className="label-tiny">Sale Price</p>
                  <div className="price-val">₹{prod.price.toLocaleString()}</div>
                </div>
                <div style={{textAlign:'right'}}>
                  <p className="label-tiny">Stock</p>
                  <div className={`stock-val ${prod.stock <= prod.minStock ? 'low' : ''}`}>
                    {prod.stock} {prod.unit || ''}
                  </div>
                </div>
              </div>
              <div className="info-grid">
                <div className="info-item">
                  <span className="info-label">HSN</span>
                  <span className="info-text">{prod.hsn || '-'}</span>
                </div>
                <div className="info-item" style={{textAlign:'right'}}>
                  <span className="info-label">Location</span>
                  <span className="info-text">{prod.location || '-'}</span>
                </div>
              </div>
            </div>

            <div className="card-footer">
              <div style={{height:'1.25rem'}}>
                {prod.stock <= prod.minStock && prod.itemType === 'Product' && (
                  <span className="alert-badge">LOW</span>
                )}
              </div>
              <button 
                onClick={(e) => deleteProduct(e, prod.id)} 
                className="btn-icon"
              >
                <Icons.Trash size={16} />
              </button>
            </div>
          </div>
        ))}
        
        {filteredProducts.length === 0 && (
          <div className="empty-state">
            <div className="empty-icon"><Icons.Inventory size={48} /></div>
            <p>No inventory items found.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default InventoryView;