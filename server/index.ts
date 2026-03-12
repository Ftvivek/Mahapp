import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { authenticateToken, AuthRequest } from './middleware';
import { randomUUID } from 'crypto';

dotenv.config();

const app = express();
// PDF base64 strings can be large, so we increase the limit
app.use(express.json({ limit: '50mb' }));
//app.use(cors());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));

const prisma = new PrismaClient();
const PORT = process.env.PORT || 5000;
const SECRET_KEY = process.env.JWT_SECRET || "super_secret_key_123";

// -------------------------
// CONFIG: AWS S3
// -------------------------
const s3 = new S3Client({
  region: "ap-south-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  }
});

const upload = multer({ storage: multer.memoryStorage() });

// -------------------------
// AUTH ROUTES
// -------------------------
app.post('/api/signup', async (req, res) => {
  const { name, email, password } = req.body;
  try {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) return res.status(400).json({ message: "User already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await prisma.user.create({
      data: { 
        id: randomUUID(),
        name, 
        email, 
        password: hashedPassword,
        updatedAt: new Date()
      }
    });
    res.status(201).json({ message: "User created", userId: newUser.id });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(400).json({ message: "Invalid credentials" });
    }
    const token = jwt.sign({ id: user.id }, SECRET_KEY, { expiresIn: '12h' });
    res.json({ message: "Login successful", token, user: { name: user.name, email: user.email } });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

// -------------------------
// PROFILE ROUTES
// -------------------------
app.get('/api/profile', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const profile = await prisma.businessProfile.findUnique({
      where: { userId: req.userId }
    });
    res.json(profile || {});
  } catch (error) {
    res.status(500).json({ message: "Error fetching profile" });
  }
});

app.post('/api/profile', authenticateToken, upload.single('logo'), async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;
    let logoUrl = undefined;

    if (req.file) {
      const filename = `logos/${userId}-${Date.now()}-${req.file.originalname}`;
      const uploadToS3 = new Upload({
        client: s3,
        params: {
          Bucket: "mahapp-logos",
          Key: filename,
          Body: req.file.buffer,
          ContentType: req.file.mimetype,
        },
      });
      const result = await uploadToS3.done();
      if ('Location' in result) logoUrl = result.Location;
    }

    const { companyName, tagline, address, city, state, pincode, phone, email, gstin, pan, cin, bankDetails } = req.body;
    const parsedBankDetails = bankDetails ? JSON.parse(bankDetails) : {};

    const profile = await prisma.businessProfile.upsert({
      where: { userId },
      update: {
        companyName, tagline, address, city, state, pincode, phone, email, gstin, pan, cin,
        bankDetails: parsedBankDetails,
        updatedAt: new Date(),
        ...(logoUrl && { logo: logoUrl })
      },
      create: {
        id: randomUUID(),
        userId,
        companyName, tagline, address, city, state, pincode, phone, email, gstin, pan, cin,
        bankDetails: parsedBankDetails,
        logo: logoUrl || "",
        updatedAt: new Date()
      }
    });
    res.json(profile);
  } catch (error) {
    res.status(500).json({ message: "Error saving profile" });
  }
});

// -------------------------
// INVENTORY (PRODUCT) ROUTES
// -------------------------
app.get('/api/inventory', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const products = await prisma.product.findMany({ where: { userId: req.userId } });
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: "Error fetching inventory" });
  }
});

app.post('/api/inventory', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const data = req.body;
    const newProduct = await prisma.product.create({
      data: {
        ...data,
        id: randomUUID(),
        userId: req.userId!,
        price: Number(data.price || 0),
        stock: Number(data.stock || 0),
        minStock: Number(data.minStock || 0),
        purchasePrice: Number(data.purchasePrice || 0),
        openingQuantity: Number(data.openingQuantity || 0),
        atPrice: Number(data.atPrice || 0),
        asOfDate: data.asOfDate ? new Date(data.asOfDate) : null,
        updatedAt: new Date()
      }
    });
    res.status(201).json(newProduct);
  } catch (error) {
    res.status(500).json({ message: "Error creating product" });
  }
});

// UPDATE Product
app.put('/api/inventory/:id', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id); // <--- Add String() here
    const { asOfDate, ...rest } = req.body;
    const updated = await prisma.product.update({
      where: { id: id, userId: String(req.userId) }, // <--- Add String() here
      data: {
        ...rest,
        price: Number(rest.price || 0),
        stock: Number(rest.stock || 0),
        minStock: Number(rest.minStock || 0),
        purchasePrice: Number(rest.purchasePrice || 0),
        asOfDate: asOfDate ? new Date(asOfDate) : null,
        updatedAt: new Date()
      }
    });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: "Error updating product" });
  }
});

// DELETE Product
app.delete('/api/inventory/:id', authenticateToken, async (req: AuthRequest, res) => {
  try {
    await prisma.product.delete({ 
      where: { id: String(req.params.id), userId: String(req.userId) } 
    });
    res.json({ message: "Product deleted" });
  } catch (error) {
    res.status(500).json({ message: "Error deleting product" });
  }
});

// -------------------------
// CATEGORY ROUTES
// -------------------------
app.get('/api/categories', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const categories = await prisma.category.findMany({ where: { userId: req.userId }, orderBy: { name: 'asc' } });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: "Error fetching categories" });
  }
});

app.post('/api/categories', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const newCat = await prisma.category.create({
      data: { id: randomUUID(), userId: req.userId!, name: req.body.name, updatedAt: new Date() }
    });
    res.status(201).json(newCat);
  } catch (error) {
    res.status(500).json({ message: "Error creating category" });
  }
});

// -------------------------
// PARTY (CUSTOMER) ROUTES
// -------------------------
app.get('/api/parties', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const parties = await prisma.party.findMany({ where: { userId: req.userId }, orderBy: { name: 'asc' } });
    res.json(parties);
  } catch (error) {
    res.status(500).json({ message: "Error fetching parties" });
  }
});

app.post('/api/parties', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const data = req.body;
    const newParty = await prisma.party.create({
      data: {
        ...data,
        id: randomUUID(),
        userId: req.userId!,
        balance: Number(data.balance || 0),
        updatedAt: new Date()
      }
    });
    res.status(201).json(newParty);
  } catch (error) {
    res.status(500).json({ message: "Error creating party" });
  }
});

// UPDATE Party
app.put('/api/parties/:id', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const updated = await prisma.party.update({
      where: { id: String(req.params.id), userId: String(req.userId) },
      data: { ...req.body, balance: Number(req.body.balance || 0), updatedAt: new Date() }
    });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: "Error updating party" });
  }
});

// DELETE Party
app.delete('/api/parties/:id', authenticateToken, async (req: AuthRequest, res) => {
  try {
    await prisma.party.delete({ 
      where: { id: String(req.params.id), userId: String(req.userId) } 
    });
    res.json({ message: "Party deleted" });
  } catch (error) {
    res.status(500).json({ message: "Error deleting party" });
  }
});

// -------------------------
// INVOICE ROUTES
// -------------------------
app.get('/api/invoices', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const invoices = await prisma.invoice.findMany({ 
      where: { userId: req.userId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(invoices);
  } catch (error) {
    console.error(error); // This will show the error in your terminal!
    res.status(500).json({ message: "Error fetching invoices" });
  }
});

app.post('/api/save-invoice', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;
    const { 
      invoiceNumber, 
      date, 
      partyName, 
      amount, 
      amountPaid, // New
      items, 
      metadata, // Contains WO, Transporter, Freight
      pdfBlob 
    } = req.body; 

    // Logic: Calculate Balance
    const total = Number(amount);
    const paid = Number(amountPaid || 0);
    const balance = total - paid; 

    // 1. Upload PDF to S3 (This will overwrite the old file if the name is the same)
    const buffer = Buffer.from(pdfBlob, 'base64');
    const fileName = `invoices/${userId}/${invoiceNumber.replace(/\//g, '-')}.pdf`;

    const uploadParams = {
      Bucket: "mahapp-logos",
      Key: fileName,
      Body: buffer,
      ContentType: "application/pdf",
    };

    await s3.send(new PutObjectCommand(uploadParams));
    const publicUrl = `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${fileName}`;

    // 2. USE UPSERT: Update if exists, Create if new
    const result = await prisma.$transaction(async (tx) => {
      
      // A. Save the Invoice
      const savedInvoice = await tx.invoice.upsert({
        where: { invoiceNumber },
        update: {
          date: new Date(date),
          partyName,
          workOrderNumber: metadata.workOrderNumber,
          transporter: metadata.transporter,
          freight: Number(metadata.freight || 0),
          amount: total,
          items: items,
          pdfUrl: publicUrl,
          updatedAt: new Date()
        },
        create: {
          id: randomUUID(),
          userId: userId,
          invoiceNumber,
          date: new Date(date),
          partyName,
          workOrderNumber: metadata.workOrderNumber,
          transporter: metadata.transporter,
          freight: Number(metadata.freight || 0),
          amount: total,
          items: items,
          pdfUrl: publicUrl,
        }
      });

      // B. Deduct Inventory Stock
      // We only do this if it's a NEW invoice (optional check)
      // Loop through each item in the invoice
      if (items && Array.isArray(items)) {
        for (const item of items) {
          if (item.productId) {
            await tx.product.update({
              where: { id: item.productId },
              data: {
                stock: {
                  decrement: Number(item.quantity) // Subtracts the quantity
                }
              }
            });
          }
        }
      }

      return savedInvoice;
    });

    res.json(result);
  } catch (error) {
    console.error("Invoice Save/Deduction Error:", error);
    res.status(500).json({ message: "Failed to save invoice and update stock" });
  }
});

// -------------------------
// QUOTATION ROUTES
// -------------------------
app.get('/api/quotations', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const quotations = await prisma.quotation.findMany({ 
      where: { userId: req.userId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(quotations);
  } catch (error) {
    res.status(500).json({ message: "Error fetching quotations" });
  }
});

app.post('/api/save-quotation', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;
    const { 
      quotationNumber, offerDate, partyName, reference, 
      kindAttention, items, terms, packagingForwarding, 
      billedTo, total, pdfBlob 
    } = req.body;  

    const buffer = Buffer.from(pdfBlob, 'base64');
    const fileName = `quotations/${userId}/${quotationNumber.replace(/\//g, '-')}.pdf`;

    await s3.send(new PutObjectCommand({
      Bucket: "mahapp-logos",
      Key: fileName,
      Body: buffer,
      ContentType: "application/pdf",
    }));

    const publicUrl = `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${fileName}`;

    const result = await prisma.quotation.upsert({
      where: { quotationNumber },
      update: {
        offerDate: new Date(offerDate),
        partyName,
        reference,
        kindAttention,
        packagingForwarding: Number(packagingForwarding),
        items: items,         // Save snapshot
        terms: terms,         // Save snapshot
        billedTo: billedTo,   // Save snapshot
        total: Number(total),
        pdfUrl: publicUrl,
        updatedAt: new Date()
      },
      create: {
        id: randomUUID(),
        userId,
        quotationNumber,
        offerDate: new Date(offerDate),
        partyName,
        reference,
        kindAttention,
        packagingForwarding: Number(packagingForwarding),
        items: items,
        terms: terms,
        billedTo: billedTo,
        total: Number(total),
        pdfUrl: publicUrl,
      }
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: "Failed to save quotation" });
  }
});

app.patch('/api/invoices/:id/payment', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { amountPaid, dueDate } = req.body;
    const invoiceId = String(req.params.id); // Forces ID to be a string

    // 1. Fetch current invoice to get the total amount
    const currentInvoice = await prisma.invoice.findUnique({
      where: { id: invoiceId, userId: String(req.userId) }
    });

    if (!currentInvoice) return res.status(404).json({ message: "Invoice not found" });

    // 2. Calculate new balance
    const total = currentInvoice.amount || 0;
    const paid = Number(amountPaid || 0);
    const balance = total - paid;

    // 3. Update the record
    const updatedInvoice = await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        amountPaid: paid,
        balanceDue: balance,
        dueDate: dueDate ? new Date(dueDate) : null,
        status: balance <= 0 ? 'Paid' : 'Partial'
      }
    });

    res.json(updatedInvoice);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error updating payment" });
  }
});

// DELETE Invoice
app.delete('/api/invoices/:id', authenticateToken, async (req: AuthRequest, res) => {
  try {
    await prisma.invoice.delete({
      where: { id: String(req.params.id), userId: String(req.userId) }
    });
    res.json({ message: "Invoice deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Error deleting invoice" });
  }
});

// DELETE Quotation
app.delete('/api/quotations/:id', authenticateToken, async (req: AuthRequest, res) => {
  try {
    await prisma.quotation.delete({
      where: { 
        id: String(req.params.id), 
        userId: String(req.userId) 
      }
    });
    res.json({ message: "Quotation deleted" });
  } catch (error) {
    res.status(500).json({ message: "Error deleting quotation" });
  }
});

// 1. Convert Quote to Performa
app.patch('/api/quotations/:id/convert', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const quote = await prisma.quotation.findUnique({ where: { id: String(req.params.id) } });
    if (!quote) return res.status(404).json({ message: "Not found" });

    const updated = await prisma.quotation.update({
      where: { id: String(req.params.id) },
      data: { 
        isPerformaInvoice: req.body.isPerforma,
        balanceDue: quote.total // Initialize balance with the total amount
      }
    });
    res.json(updated);
  } catch (error) { res.status(500).json({ message: "Error" }); }
});

// 2. Update Performa Payment (Mirror of Invoice payment route)
app.patch('/api/quotations/:id/payment', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const { amountPaid, dueDate } = req.body;
    const quote = await prisma.quotation.findUnique({ where: { id: String(req.params.id) } });
    if (!quote) return res.status(404).json({ message: "Not found" });

    const balance = (quote.total || 0) - Number(amountPaid || 0);
    const updated = await prisma.quotation.update({
      where: { id: String(req.params.id) },
      data: {
        amountPaid: Number(amountPaid),
        balanceDue: balance,
        dueDate: dueDate ? new Date(dueDate) : null
      }
    });
    res.json(updated);
  } catch (error) { res.status(500).json({ message: "Error" }); }
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));