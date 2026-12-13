import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../../context/AppContext';
import { MinimartProduct, MinimartCategory } from '../../../types';
import { CreateProductModal } from './CreateProductModal';
import { ProductDetailModal } from './ProductDetailModal';
import { ReportProductModal } from './ReportProductModal';
import {
  ShoppingBag,
  Search,
  Filter,
  Plus,
  Tag,
  MapPin,
  Clock,
  Phone,
  MessageCircle,
  ShieldCheck,
  Crown,
  Zap,
  Sparkles,
  DollarSign,
  ArrowUpDown,
  AlertCircle,
  Eye,
  CheckCircle2,
  Trash2,
  Edit3,
} from 'lucide-react';
import { TwitterVerifiedBadge, PremiumPackageBadge } from '../../ui/UserBadgeItem';
import { openExternalWhatsApp } from '../../../lib/whatsappUtils';

export const MinimartView: React.FC = () => {
  const {
    currentUser,
    role,
    minimartProducts,
    minimartCategories,
    minimartConfig,
    checkUserListingEligibility,
    deleteMinimartProduct,
    setActiveTab,
    openWalletModal,
  } = useApp();

  // Filters State
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');
  const [conditionFilter, setConditionFilter] = useState<string>('all');
  const [sellerTierFilter, setSellerTierFilter] = useState<'all' | 'vip' | 'premium' | 'free'>('all');
  const [viewMode, setViewMode] = useState<'all' | 'my_listings'>('all');
  const [visibleCount, setVisibleCount] = useState<number>(12);

  useEffect(() => {
    setVisibleCount(12);
  }, [selectedCategory, searchQuery, sortBy, conditionFilter, sellerTierFilter, viewMode]);

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<MinimartProduct | null>(null);
  const [editingProduct, setEditingProduct] = useState<MinimartProduct | null>(null);
  const [reportingProduct, setReportingProduct] = useState<MinimartProduct | null>(null);
  const [productToDelete, setProductToDelete] = useState<MinimartProduct | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const eligibility = checkUserListingEligibility();

  // Filter & Sort Products
  const filteredProducts = useMemo(() => {
    const now = Date.now();
    return minimartProducts.filter((product) => {
      // Exclude removed
      if (product.status === 'removed') return false;

      // If viewing "My Listings", include active, expired, and archived for this user
      if (viewMode === 'my_listings') {
        return (
          product.sellerId === currentUser.id ||
          (!!currentUser?.name && !!product.sellerName && currentUser.name.toLowerCase() === product.sellerName.toLowerCase())
        );
      }

      // In public discovery, only show active and non-expired listings
      if (product.status !== 'active') return false;
      if (product.expiresAt) {
        const exp = new Date(product.expiresAt).getTime();
        if (now >= exp) return false;
      }

      // Category filter
      if (selectedCategory !== 'all' && product.categoryId !== selectedCategory) {
        return false;
      }

      // Condition filter
      if (conditionFilter !== 'all' && product.condition !== conditionFilter) {
        return false;
      }

      // Seller Tier filter (VIP, Premium, Free)
      if (sellerTierFilter !== 'all') {
        const tier = (product.subscriptionPlan || (product as any).sellerTier || 'free').toLowerCase();
        if (sellerTierFilter === 'vip' && !tier.includes('vip') && !tier.includes('titan')) return false;
        if (sellerTierFilter === 'premium' && (tier.includes('vip') || tier.includes('free') || tier === 'basic')) return false;
        if (sellerTierFilter === 'free' && (!tier.includes('free') && tier !== 'basic')) return false;
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = product.productName.toLowerCase().includes(q);
        const matchesDesc = product.description.toLowerCase().includes(q);
        const matchesSeller = (product.sellerName || '').toLowerCase().includes(q);
        const matchesLocation = ((product as any).locationCampus || product.location || '').toLowerCase().includes(q);
        const matchesTags = ((product as any).tags || []).some((t: string) => t.toLowerCase().includes(q));
        if (!matchesName && !matchesDesc && !matchesSeller && !matchesLocation && !matchesTags) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [minimartProducts, selectedCategory, searchQuery, sortBy, conditionFilter, sellerTierFilter, viewMode, currentUser.id, currentUser.name]);

  // Handle Delete Confirmation
  const handleConfirmDelete = async () => {
    if (!productToDelete) return;
    setIsDeleting(true);
    try {
      const targetId = productToDelete.id || productToDelete.productId;
      await deleteMinimartProduct(targetId);
      if (selectedProduct && (selectedProduct.id === targetId || selectedProduct.productId === targetId)) {
        setSelectedProduct(null);
      }
      setProductToDelete(null);
    } catch (err) {
      console.error('Failed to delete minimart product:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  // Open WhatsApp Link directly (iOS Safari & PWA safe)
  const handleOpenWhatsApp = (e: React.MouseEvent, product: MinimartProduct) => {
    e.stopPropagation();
    const cleanPhone = (product.whatsappNumber || '').replace(/[^0-9]/g, '');
    const waPhone = cleanPhone.startsWith('0')
      ? `234${cleanPhone.slice(1)}`
      : cleanPhone.startsWith('234')
      ? cleanPhone
      : `234${cleanPhone}`;

    const messageText = encodeURIComponent(
      `Hello ${product.sellerName || 'Scholar'}, I saw your listing for "${product.productName}" (₦${product.price.toLocaleString()}) on Grobaax Minimart. Is it still available on campus?`
    );
    openExternalWhatsApp(`https://wa.me/${waPhone}?text=${messageText}`);
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Hero Header & User Sell Callout */}
      <div className="p-3.5 sm:p-5 rounded-xl sm:rounded-2xl bg-[#0F2761] text-white border border-blue-800/50 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-[#F5B71A]">
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span>Grobaax Minimart · Student Marketplace</span>
            </div>
            <h2 className="text-[16px] sm:text-xl font-bold tracking-tight text-white leading-snug">
              List your skills, handouts &amp; campus items
            </h2>
            <p className="text-[11.5px] sm:text-xs text-blue-100/85 max-w-xl leading-relaxed">
              Discover textbooks, gadgets, hostel essentials, and student services with direct WhatsApp contact and zero middleman fees.
            </p>
          </div>

          {/* Sell CTA & Tier Status */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="gbx-btn-gold px-3.5 py-2 text-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>List a Product</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'all' ? 'my_listings' : 'all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 border ${
                viewMode === 'my_listings'
                  ? 'bg-white text-[#0F2761] border-white shadow-xs'
                  : 'bg-white/10 hover:bg-white/15 text-white border-white/15'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>{viewMode === 'my_listings' ? 'All Products' : 'My Listings'}</span>
            </button>
          </div>
        </div>

        {/* User Tier Status Bar */}
        <div className="pt-2.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-blue-100/90">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {eligibility.userTier === 'free' ? (
              <>
                <span className="font-semibold text-[#F5B71A]">
                  Free Scholar · Listing requires Premium or VIP
                </span>
                <button
                  type="button"
                  onClick={() => openWalletModal('upgrade')}
                  className="inline-flex items-center gap-1 text-[#F5B71A] hover:text-amber-300 font-bold underline underline-offset-2 cursor-pointer"
                >
                  <Zap className="w-3 h-3 fill-current" />
                  <span>Upgrade to Sell</span>
                </button>
              </>
            ) : eligibility.userTier === 'vip' ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
                <Crown className="w-3.5 h-3.5 text-[#F5B71A] fill-current shrink-0" />
                <span>
                  VIP Seller · {eligibility.remainingToday}/{eligibility.dailyLimit} left today · {eligibility.listingDurationHours}h live
                </span>
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-semibold text-blue-100">
                  Premium Seller · {eligibility.remainingToday}/{eligibility.dailyLimit} left today · {eligibility.listingDurationHours}h live
                </span>
                <button
                  type="button"
                  onClick={() => openWalletModal('upgrade')}
                  className="text-[#F5B71A] hover:text-amber-300 underline underline-offset-2 font-semibold cursor-pointer"
                >
                  Upgrade to VIP (48h)
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 text-[11px] text-blue-200/80">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Direct WhatsApp · Zero Commission</span>
          </div>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition cursor-pointer shrink-0 whitespace-nowrap border ${
            selectedCategory === 'all'
              ? 'bg-[#0F2761] dark:bg-blue-600 text-white border-[#0F2761] dark:border-blue-600 shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-500/40'
          }`}
        >
          All Items ({minimartProducts.filter(p => p.status === 'active').length})
        </button>

        {minimartCategories.map((cat) => {
          const count = minimartProducts.filter(p => p.categoryId === cat.id && p.status === 'active').length;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition cursor-pointer shrink-0 whitespace-nowrap flex items-center gap-1.5 border ${
                selectedCategory === cat.id
                  ? 'bg-[#0F2761] dark:bg-blue-600 text-white border-[#0F2761] dark:border-blue-600 shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-500/40'
              }`}
            >
              <span>{cat.name}</span>
              <span className={`text-[10px] tabular-nums ${
                selectedCategory === cat.id ? 'text-blue-200' : 'text-slate-400'
              }`}>
                ({count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Sort Toolbar */}
      <div className="gbx-card p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
        <div className="relative w-full sm:w-72 lg:w-80">
          <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search textbooks, laptops, hostel gear..."
            className="w-full pl-8 sm:pl-9 pr-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-blue-600 focus:outline-hidden"
          />
        </div>

        <div className="grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
          <select
            value={sellerTierFilter}
            onChange={e => setSellerTierFilter(e.target.value as any)}
            className="w-full sm:w-auto min-w-0 px-2 sm:px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-blue-600 focus:outline-hidden cursor-pointer truncate"
          >
            <option value="all">All Sellers</option>
            <option value="vip">VIP Scholars</option>
            <option value="premium">Premium Scholars</option>
            <option value="free">Free Scholars</option>
          </select>

          <select
            value={conditionFilter}
            onChange={e => setConditionFilter(e.target.value)}
            className="w-full sm:w-auto min-w-0 px-2 sm:px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-blue-600 focus:outline-hidden cursor-pointer truncate"
          >
            <option value="all">Condition</option>
            <option value="Brand New">Brand New</option>
            <option value="Like New">Like New</option>
            <option value="Used - Good">Used - Good</option>
            <option value="Used - Fair">Used - Fair</option>
            <option value="Service">Campus Service</option>
          </select>

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as any)}
            className="w-full sm:w-auto min-w-0 px-2 sm:px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-blue-600 focus:outline-hidden cursor-pointer truncate"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low</option>
            <option value="price_desc">Price: High</option>
          </select>
        </div>
      </div>

      {/* Products Grid */}
      {filteredProducts.length === 0 ? (
        <div className="gbx-card p-6 sm:p-10 text-center space-y-3">
          <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#0F2761] dark:text-blue-400 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-5 h-5 sm:w-7 sm:h-7" />
          </div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
            {viewMode === 'my_listings'
              ? eligibility.userTier === 'free'
                ? 'Seller Subscription Required'
                : 'No Listings Yet'
              : 'No Products Found'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            {viewMode === 'my_listings'
              ? eligibility.userTier === 'free'
                ? 'Free scholars cannot list items yet. Upgrade your subscription to Premium or VIP to start selling textbooks, gadgets, and student services on Minimart.'
                : `You haven't listed any items yet. You have ${eligibility.remainingToday} of ${eligibility.dailyLimit} listings available today.`
              : 'There are no active listings matching your current category or search query.'}
          </p>
          <button
            type="button"
            onClick={() => {
              if (selectedCategory !== 'all' || searchQuery || conditionFilter !== 'all') {
                setSelectedCategory('all');
                setSearchQuery('');
                setConditionFilter('all');
                setViewMode('all');
              } else if (viewMode === 'my_listings' && eligibility.userTier === 'free') {
                openWalletModal('upgrade');
              } else {
                setIsCreateOpen(true);
              }
            }}
            className="gbx-btn-primary px-4 py-2 text-xs cursor-pointer"
          >
            {selectedCategory !== 'all' || searchQuery || conditionFilter !== 'all'
              ? 'Clear Filters'
              : viewMode === 'my_listings' && eligibility.userTier === 'free'
              ? 'Upgrade to Start Selling'
              : 'List First Item'}
          </button>
        </div>
      ) : (
        <div className="space-y-3.5 sm:space-y-4">
        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3.5">
          {filteredProducts.slice(0, visibleCount).map((product) => {
            const isOwner =
              currentUser.id === product.sellerId ||
              (!!currentUser?.name && !!product.sellerName && currentUser.name.toLowerCase() === product.sellerName.toLowerCase()) ||
              role === 'admin';
            const productImage =
              (product.imageUrls && product.imageUrls.length > 0 && product.imageUrls[0]) ||
              (product as any).images?.[0] ||
              'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=480&auto=format&fit=crop&q=75';

            return (
              <div
                key={product.id}
                onClick={() => setSelectedProduct(product)}
                className="gbx-card group hover:border-blue-500/50 hover:shadow-md transition-all overflow-hidden flex flex-col cursor-pointer"
              >
                {/* Product Image */}
                <div className="relative h-36 min-[380px]:h-32 sm:h-44 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <img
                    src={productImage}
                    alt={product.productName}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      (e.target as any).src = 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=480&auto=format&fit=crop&q=75';
                    }}
                  />

                  {/* Single Clean Condition Tag */}
                  {product.condition && (
                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-slate-950/75 text-white text-[10px] font-semibold">
                      {product.condition}
                    </span>
                  )}

                  {/* Category Label on Desktop */}
                  <span className="hidden sm:inline-block absolute top-2 right-2 px-2 py-0.5 rounded-md bg-[#0F2761]/90 text-white text-[10px] font-semibold">
                    {product.categoryName || 'Item'}
                  </span>

                  {/* Expired Tag if in my listings */}
                  {product.status === 'expired' && (
                    <div className="absolute inset-0 bg-slate-950/70 flex items-center justify-center">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 text-[10px] sm:text-xs font-bold uppercase tracking-wide">
                        Listing Expired
                      </span>
                    </div>
                  )}
                </div>

                {/* Card Content */}
                <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between space-y-2">
                  <div className="space-y-1">
                    {/* Price & Negotiable */}
                    <div className="flex items-center justify-between gap-1">
                      <div className="text-[13px] sm:text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        ₦{product.price.toLocaleString()}
                      </div>
                      <span className={`text-[10px] font-semibold ${
                        (product as any).isNegotiable
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400'
                      }`}>
                        {(product as any).isNegotiable ? 'Negotiable' : 'Fixed'}
                      </span>
                    </div>

                    {/* Title */}
                    <h3 className="font-bold text-[12px] sm:text-sm text-slate-900 dark:text-slate-100 line-clamp-1 group-hover:text-[#0F2761] dark:group-hover:text-blue-400 transition-colors">
                      {product.productName}
                    </h3>

                    {/* Location */}
                    <div className="flex items-center gap-1 text-[10.5px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                      <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                      <span className="truncate">{(product as any).locationCampus || product.location || 'Main Campus'}</span>
                    </div>
                  </div>

                  {/* Seller Details & Direct Action */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <img
                        src={product.sellerProfileImage || (product as any).sellerAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=96&auto=format&fit=crop&q=75'}
                        alt={product.sellerName}
                        loading="lazy"
                        decoding="async"
                        className="w-5 h-5 sm:w-6 sm:h-6 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                      />
                      <div className="min-w-0 flex items-center gap-1">
                        <span className="text-[10.5px] sm:text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate block">
                          {product.sellerName}
                        </span>
                        {(product as any).sellerVerified !== false && (
                          <TwitterVerifiedBadge className="w-3 h-3 shrink-0" />
                        )}
                        <PremiumPackageBadge
                          tier={product.subscriptionPlan || (product as any).sellerTier || 'free'}
                          className="hidden sm:inline-flex"
                        />
                      </div>
                    </div>

                    {/* Action Controls */}
                    <div className="flex items-center gap-1 shrink-0">
                      {isOwner && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingProduct(product);
                            }}
                            title="Edit Listing"
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setProductToDelete(product);
                            }}
                            title="Delete Listing"
                            className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white transition cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={(e) => handleOpenWhatsApp(e, product)}
                        title="Chat on WhatsApp"
                        className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white transition cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {visibleCount < filteredProducts.length && (
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + 12)}
              className="gbx-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Load More Listings ({filteredProducts.length - visibleCount} remaining)
            </button>
          </div>
        )}
        </div>
      )}

      {/* Modals */}
      <CreateProductModal
        isOpen={isCreateOpen || !!editingProduct}
        onClose={() => {
          setIsCreateOpen(false);
          setEditingProduct(null);
        }}
        initialProduct={editingProduct}
      />

      <ProductDetailModal
        isOpen={!!selectedProduct}
        onClose={() => setSelectedProduct(null)}
        product={selectedProduct}
        onEdit={(p) => setEditingProduct(p)}
        onReport={(p) => setReportingProduct(p)}
        onDelete={(p) => setProductToDelete(p)}
      />

      <ReportProductModal
        isOpen={!!reportingProduct}
        onClose={() => setReportingProduct(null)}
        product={reportingProduct}
      />

      {/* Custom Delete Confirmation Modal */}
      {productToDelete && (
        <div className="gbx-modal-backdrop animate-in fade-in duration-200">
          <div className="gbx-modal-panel w-full max-w-md overflow-hidden p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  Delete Listing?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  This will permanently remove this item from Grobaax Minimart.
                </p>
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700/60 flex items-center gap-3">
              <div className="w-12 h-12 rounded-lg bg-slate-200 dark:bg-slate-700 overflow-hidden shrink-0">
                <img
                  src={
                    (productToDelete.imageUrls && productToDelete.imageUrls[0]) ||
                    (productToDelete as any).images?.[0] ||
                    'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=200&auto=format&fit=crop&q=75'
                  }
                  alt={productToDelete.productName}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                  {productToDelete.productName}
                </div>
                <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  ₦{productToDelete.price?.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-400">
                  {productToDelete.categoryName || 'Minimart item'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setProductToDelete(null)}
                className="gbx-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                {isDeleting ? (
                  <>
                    <span className="animate-spin w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Listing</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
