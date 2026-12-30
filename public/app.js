(() => {
  "use strict";

  let products = [
    {id:1,name:"Cocoa",category:"Grains",price:190,unit:"100 g",color:"#6c3d29",image:"https://images.unsplash.com/photo-1575377744071-61a7f1a9c4a3?auto=format&fit=crop&w=600&q=85"},
    {id:2,name:"Brown Rice",category:"Grains",price:130,unit:"1 kg",color:"#9f8357",image:"https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=85"},
    {id:3,name:"Red Apples",category:"Fruits",price:90,unit:"1 kg",color:"#c84d43",image:"https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=600&q=85"},
    {id:4,name:"Basmati Rice",category:"Grains",price:70,unit:"1 kg",color:"#b99b66",image:"https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?auto=format&fit=crop&w=600&q=85"},
    {id:5,name:"Corn",category:"Vegetables",price:50,unit:"1 kg",color:"#dcb84b",image:"https://images.unsplash.com/photo-1551754655-cd27e38d2076?auto=format&fit=crop&w=600&q=85"},
    {id:6,name:"Oats",category:"Grains",price:170,unit:"1 kg",color:"#a88d68",image:"https://images.unsplash.com/photo-1614961233913-a5113a4a34ed?auto=format&fit=crop&w=600&q=85"},
    {id:7,name:"Soy Beans",category:"Grains",price:40,unit:"1 kg",color:"#dad0ad",image:"https://images.unsplash.com/photo-1587049633312-d628ae50a8ae?auto=format&fit=crop&w=600&q=85"},
    {id:8,name:"Quinoa",category:"Grains",price:170,unit:"1 kg",color:"#c7b78f",image:"https://images.unsplash.com/photo-1599599810769-bcde5a160d32?auto=format&fit=crop&w=600&q=85"},
    {id:9,name:"Oranges",category:"Fruits",price:85,unit:"1 kg",color:"#e48b38",image:"https://images.unsplash.com/photo-1547514701-42782101795e?auto=format&fit=crop&w=600&q=85"},
    {id:10,name:"Bananas",category:"Fruits",price:127,unit:"1 kg",color:"#dcb84b",image:"https://images.unsplash.com/photo-1603833665858-e61d17a86224?auto=format&fit=crop&w=600&q=85"},
    {id:11,name:"Strawberries",category:"Fruits",price:19,unit:"100 g",color:"#c94b45",image:"https://images.unsplash.com/photo-1464965911861-746a04b4bca6?auto=format&fit=crop&w=600&q=85"},
    {id:12,name:"Blueberries",category:"Fruits",price:490,unit:"150 g",color:"#4d5f96",image:"https://images.unsplash.com/photo-1498557850523-fd3d118b962e?auto=format&fit=crop&w=600&q=85"},
    {id:13,name:"Tomatoes",category:"Vegetables",price:45,unit:"1 kg",color:"#d85b43",image:"https://images.unsplash.com/photo-1546470427-e5ac89d40ba8?auto=format&fit=crop&w=600&q=85"},
    {id:14,name:"Potatoes",category:"Vegetables",price:127,unit:"1 kg",color:"#c79a63",image:"https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=600&q=85"},
    {id:15,name:"Carrots",category:"Vegetables",price:78,unit:"1 kg",color:"#e58a3b",image:"https://images.unsplash.com/photo-1447175008436-054170c2e979?auto=format&fit=crop&w=600&q=85"},
    {id:16,name:"Onions",category:"Vegetables",price:55,unit:"1 kg",color:"#b87362",image:"https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=85"},
    {id:17,name:"Cabbage",category:"Vegetables",price:12,unit:"1 kg",color:"#91b86a",image:"https://images.unsplash.com/photo-1594282486552-05b4d80fbb9f?auto=format&fit=crop&w=600&q=85"},
    {id:18,name:"Broccoli",category:"Vegetables",price:55,unit:"1 kg",color:"#4f8054",image:"https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?auto=format&fit=crop&w=600&q=85"},
    {id:19,name:"Spinach",category:"Vegetables",price:24,unit:"1 kg",color:"#4a7d4e",image:"https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=600&q=85"},
    {id:20,name:"Cucumbers",category:"Vegetables",price:32,unit:"1 kg",color:"#78a66c",image:"https://images.unsplash.com/photo-1604977042946-1eecc30f269e?auto=format&fit=crop&w=600&q=85"}
  ];
  const starterProducts=products;

  const keys={cart:"buyfarm_cart",delivery:"buyfarm_delivery"},ownerKeyStorageKey="buyfarm_owner_key";
  const returnPages=new Set(["index.html","products.html","productsfruits.html","productsgrains.html","productsvegetables.html","cart.html","orders.html","account.html","wishlist.html","admin.html"]);
  const safeReturnPage=(fallback="account.html")=>{const page=sessionStorage.getItem("buyfarm_return");sessionStorage.removeItem("buyfarm_return");return returnPages.has(page)?page:fallback;};
  const authenticatedReturnPage=()=>{const requested=safeReturnPage();return signedInUser?.is_admin?"admin.html":requested;};
  const read=(key,fallback)=>{try{const value=localStorage.getItem(key);return value?JSON.parse(value):fallback;}catch{return fallback;}};
  const write=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
  const cart=()=>{const saved=read(keys.cart,[]);if(!Array.isArray(saved))return [];return saved.map(item=>{const product=products.find(entry=>entry.id===Number(item.id)),quantity=Number(item.quantity);return product&&Number.isInteger(quantity)&&quantity>0?{...product,quantity:Math.min(quantity,50)}:null;}).filter(Boolean);};
  const saveCart=value=>write(keys.cart,value);
  const money=value=>`₹${Number(value).toLocaleString("en-IN")}`;
  const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[char]));
  const api=async(path,options={})=>{
    const requestedUrl=new URL(path,location.origin),functionUrl=new URL("/api/handler",location.origin);
    functionUrl.searchParams.set("__path",requestedUrl.pathname);
    requestedUrl.searchParams.forEach((value,key)=>functionUrl.searchParams.append(key,value));
    const response=await fetch(functionUrl,{credentials:"same-origin",...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});
    const result=await response.json().catch(()=>({}));
    if(!response.ok){const error=new Error(result.error||"Something went wrong. Please try again.");error.status=response.status;throw error;}
    return result;
  };
  const storefrontPages=new Set(["index.html","products.html","productsfruits.html","productsgrains.html","productsvegetables.html","buyonline.html","cart.html","payment.html","wishlist.html"]);
  const currentPageName=location.pathname.split("/").pop()||"index.html";
  const shouldShowStoreStatus=storefrontPages.has(currentPageName);
  function displayStorePaused(isPaused){
    let overlay=document.getElementById("storePausedOverlay");
    if(!isPaused){overlay?.remove();return;}
    if(overlay)return;
    overlay=document.createElement("section");overlay.id="storePausedOverlay";overlay.className="store-paused-overlay";overlay.setAttribute("role","alertdialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-labelledby","storePausedTitle");overlay.setAttribute("aria-describedby","storePausedMessage");overlay.tabIndex=-1;
    overlay.innerHTML='<div class="store-paused-card"><span class="store-paused-mark" aria-hidden="true">🌿</span><span class="store-paused-eyebrow">A QUICK FARM BREAK</span><h1 id="storePausedTitle">We’re pausing orders for now</h1><p id="storePausedMessage">BuyFarm is temporarily not taking new orders. Please check back soon.</p><span class="store-paused-footnote">Your saved account and order history are still available.</span></div>';
    document.body.append(overlay);overlay.focus({preventScroll:true});
  }
  async function refreshStoreAvailability(){
    try{const status=await api("/api/store-status");displayStorePaused(status.acceptingOrders===false);}
    catch{}
  }
  if(shouldShowStoreStatus){refreshStoreAvailability();setInterval(refreshStoreAvailability,15000);}
  let signedInUser=null;
  let wishlistIds=new Set();
  let accountServiceError="";
  const authReady=api("/api/auth/me").then(result=>{signedInUser={...result.user,is_admin:Boolean(result.isAdmin)};return signedInUser;}).catch(error=>{if(error.status!==401)accountServiceError=error.message;return null;});
  const updateAccountLinks=()=>{
    const link=document.querySelector(".nav-button.primary");
    if(!link)return;
    link.href=signedInUser?"account.html":"login.html";
    link.textContent=signedInUser?"My account":"Sign in";
    let logout=document.getElementById("logoutButton");
    if(signedInUser&&!logout){logout=document.createElement("button");logout.type="button";logout.id="logoutButton";logout.className="nav-button logout-button";logout.textContent="Sign out";link.after(logout);}
    if(!signedInUser&&logout)logout.remove();
    let ownerLink=document.getElementById("ownerDashboardLink");
    if(signedInUser?.is_admin&&!ownerLink){ownerLink=document.createElement("a");ownerLink.id="ownerDashboardLink";ownerLink.className="nav-button owner-nav-link";ownerLink.href="admin.html";ownerLink.textContent="Orders";(document.getElementById("logoutButton")||link).after(ownerLink);}
    if(!signedInUser?.is_admin&&ownerLink)ownerLink.remove();
  };
  authReady.then(async()=>{
    updateAccountLinks();
    const currentPage=location.pathname.split("/").pop();
    if(signedInUser?.is_admin&&currentPage==="admin.html"&&new URLSearchParams(location.search).get("oauth")==="success")sessionStorage.removeItem(ownerKeyStorageKey);
    if(signedInUser?.is_admin&&["login.html","register.html"].includes(currentPage)){sessionStorage.removeItem(ownerKeyStorageKey);location.replace("admin.html");return;}
    if(!signedInUser&&accountServiceError){document.querySelectorAll("[data-account-status]").forEach(status=>{status.textContent="Account storage is temporarily unavailable. Please try again in a moment.";status.hidden=false;});}
    if(signedInUser){try{const result=await api("/api/wishlist");wishlistIds=new Set(result.productIds);document.querySelectorAll("[data-wishlist]").forEach(button=>setWishlistButton(button,wishlistIds.has(Number(button.dataset.wishlist))));}catch{}}
    if(location.pathname.endsWith("payment.html")){
      if(!signedInUser){sessionStorage.setItem("buyfarm_return","cart.html");location.replace("login.html");}
      else if(!cart().length)location.replace("products.html");
      else if(!read(keys.delivery,null))location.replace("cart.html?checkout=1");
    }
  });

  const productFallback=(product)=>{
    const emoji={Fruits:"🍎",Vegetables:"🥬",Grains:"🌾"}[product.category]||"🌱";
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="380"><rect width="600" height="380" fill="${product.category==="Fruits"?"#fff4df":product.category==="Vegetables"?"#edf6ef":"#f4efd9"}"/><circle cx="300" cy="155" r="88" fill="${product.color}" opacity=".95"/><text x="300" y="175" text-anchor="middle" font-size="82">${emoji}</text><text x="300" y="300" text-anchor="middle" font-family="Arial" font-size="34" fill="#173f27">${product.name}</text></svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  };

  let toastTimer;
  const toast=message=>{
    let element=document.getElementById("buyfarm-toast");
    if(!element){element=document.createElement("div");element.id="buyfarm-toast";element.className="toast";element.setAttribute("role","status");document.body.appendChild(element);}
    element.textContent=message;element.classList.add("show");
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>element.classList.remove("show"),2400);
  };
  const showAccountStatus=(message,actionText,actionHref)=>{
    const target=document.querySelector("[data-account-status]");
    if(!target){toast(message);return;}
    target.hidden=false;target.replaceChildren(document.createTextNode(message));
    if(actionText&&actionHref){const action=document.createElement("a");action.className="account-status-link";action.href=actionHref;action.textContent=actionText;target.append(document.createTextNode(" "),action);}
  };
  api("/api/auth/providers").then(({google})=>{
    if(!google)return;
    document.querySelectorAll("[data-google-auth]").forEach(link=>{
      const requested=sessionStorage.getItem("buyfarm_return")||"account.html";
      const endpoint=new URL("/api/handler",location.origin);
      endpoint.searchParams.set("__path","/api/auth/google/start");
      endpoint.searchParams.set("return",requested);
      link.href=endpoint.toString();link.hidden=false;
    });
  }).catch(()=>{});
  const authParams=new URLSearchParams(location.search),oauthResult=authParams.get("oauth");
  if(oauthResult){
    if(oauthResult==="success")sessionStorage.removeItem("buyfarm_return");
    if(oauthResult==="failed")toast("Google sign-in did not complete. Try again or use your password.");
    if(oauthResult==="unconfigured")toast("Google sign-in has not been configured yet.");
    if(oauthResult==="unregistered"&&document.getElementById("registerForm")){
      const registerForm=document.getElementById("registerForm"),email=authParams.get("email")||"",name=authParams.get("name")||"",returnPage=authParams.get("return");
      if(registerForm.elements.email)registerForm.elements.email.value=email;
      if(registerForm.elements.name&&name)registerForm.elements.name.value=name.slice(0,80);
      if(returnPages.has(returnPage))sessionStorage.setItem("buyfarm_return",returnPage);
      showAccountStatus("That Google email isn’t linked to a BuyFarm account yet. Create your account below with this email, then you can use Google sign-in next time.");
      registerForm.elements.name?.focus({preventScroll:true});
    }
    const cleanUrl=new URL(location.href);["oauth","email","name","return"].forEach(key=>cleanUrl.searchParams.delete(key));history.replaceState({},"",cleanUrl);
  }
  if(document.getElementById("registerForm")&&!oauthResult){
    const registerForm=document.getElementById("registerForm"),params=new URLSearchParams(location.search),email=params.get("email"),returnPage=params.get("return");
    if(email&&registerForm.elements.email)registerForm.elements.email.value=email;
    if(returnPages.has(returnPage))sessionStorage.setItem("buyfarm_return",returnPage);
    if(email||returnPage){const cleanUrl=new URL(location.href);cleanUrl.searchParams.delete("email");cleanUrl.searchParams.delete("return");history.replaceState({},"",cleanUrl);}
  }

  // Product filtering and search share one state so either control can be used
  // without unexpectedly clearing the other.
  let activeCategory="All";
  const filterProducts=()=>{
    const query=(document.getElementById("searchInput")?.value||"").trim().toLowerCase();
    const filtered=products.filter(product=>product.active!==false&&(activeCategory==="All"||product.category===activeCategory)&&`${product.name} ${product.category}`.toLowerCase().includes(query));
    renderProducts("shopProducts",filtered);
    const empty=document.getElementById("noProducts");
    if(empty)empty.hidden=filtered.length>0;
  };

  const cartButton=document.getElementById("cartButton");
  if(cartButton){
    const count=cartButton.querySelector(".count");
    cartButton.innerHTML=`<span class="cart-symbol" aria-hidden="true">🛒</span> Cart ${count?`<span class="count" id="cartCount">${count.textContent}</span>`:"<span class=\"count\" id=\"cartCount\">0</span>"}`;
  }

  const setWishlistButton=(button,saved)=>{button.setAttribute("aria-pressed",String(saved));button.textContent=saved?"♥":"♡";button.setAttribute("aria-label",`${saved?"Remove":"Save"} ${products.find(item=>item.id===Number(button.dataset.wishlist))?.name||"product"} ${saved?"from":"to"} your wishlist`);};

  document.querySelectorAll(".main-nav a").forEach(link=>{
    const currentPage=decodeURIComponent(location.pathname.split("/").pop());
    if(link.pathname===location.pathname||link.getAttribute("href")===currentPage||(currentPage.startsWith("products")&&link.getAttribute("href")==="products.html")){
      link.classList.add("active");
    }
  });

  const renderProducts=(targetId,items)=>{
    const target=document.getElementById(targetId);
    if(!target)return;
    target.innerHTML=items.map(product=>`
      <article class="product-card" data-category="${escapeHtml(product.category)}">
        <div class="product-visual"><img class="product-image" src="${escapeHtml(product.image||productFallback(product))}" data-fallback="${escapeHtml(productFallback(product))}" alt="${escapeHtml(product.name)}" loading="lazy">${product.featured?'<span class="product-trending">Trending</span>':""}<button type="button" class="wishlist-button" data-wishlist="${Number(product.id)}" aria-label="${wishlistIds.has(product.id)?`Remove ${escapeHtml(product.name)} from your wishlist`:`Save ${escapeHtml(product.name)} to your wishlist`}" aria-pressed="${wishlistIds.has(product.id)}">${wishlistIds.has(product.id)?"♥":"♡"}</button></div>
        <div class="product-info">
          <span class="product-category">${escapeHtml(product.category)} · ${escapeHtml(product.unit)}</span>
          <h3>${escapeHtml(product.name)}</h3>
          <div class="product-row"><strong class="price">${money(product.price)}</strong>
            <button type="button" class="add-button" data-add="${Number(product.id)}" aria-label="Add ${escapeHtml(product.name)} to cart">+</button>
          </div>
          <div class="product-feedback"><span class="product-rating" aria-label="${product.reviewCount?`${Number(product.rating).toFixed(1)} out of 5 stars`:"No ratings yet"}"><span aria-hidden="true">${product.reviewCount?"★".repeat(Math.round(product.rating))+"☆".repeat(5-Math.round(product.rating)):"☆☆☆☆☆"}</span> ${product.reviewCount?`${Number(product.rating).toFixed(1)} · ${Number(product.reviewCount)} reviews`:"No ratings yet"}</span><a class="product-review-link" href="orders.html">Rate after delivery · My orders</a></div>
        </div>
      </article>`).join("");
    target.querySelectorAll(".product-image").forEach(image=>image.addEventListener("error",()=>{image.src=image.dataset.fallback;image.removeAttribute("data-fallback");},{once:true}));
  };
  const refreshProductListings=()=>{
    const available=products.filter(product=>product.active!==false);
    const featured=[...available].sort((a,b)=>Number(Boolean(b.featured))-Number(Boolean(a.featured)));
    renderProducts("featuredProducts",featured.slice(0,4));
    if(document.getElementById("shopProducts"))filterProducts();
    renderProducts("orderRecommendations",available.slice(0,4));
    const category=document.getElementById("categoryProducts");
    if(category)renderProducts("categoryProducts",available.filter(product=>product.category===category.dataset.category));
    const wishlist=document.getElementById("wishlistProducts");
    if(wishlist&&signedInUser)renderProducts("wishlistProducts",available.filter(product=>wishlistIds.has(product.id)));
    renderCart();
    renderCheckoutSummary();
    renderDeliveryTotal();
  };
  renderProducts("featuredProducts",products.slice(0,4));
  renderProducts("shopProducts",products);
  renderProducts("orderRecommendations",products.slice(0,4));
  api("/api/products").then(({products:serverProducts=[]})=>{
    products=serverProducts.map(saved=>{const fallback=starterProducts.find(product=>product.id===Number(saved.id))||{};return {...fallback,...saved,id:Number(saved.id),price:Number(saved.price),image:saved.image||fallback.image||"",rating:Number(saved.rating)||0,reviewCount:Number(saved.reviewCount)||0};});
    refreshProductListings();
  }).catch(()=>{});

  const categoryGrid=document.getElementById("categoryProducts");
  if(categoryGrid)renderProducts("categoryProducts",products.filter(product=>product.category===categoryGrid.dataset.category));

  const search=document.getElementById("searchInput");
  if(search)search.addEventListener("input",filterProducts);

  document.querySelectorAll(".filter").forEach(filter=>{
    filter.addEventListener("click",()=>{
      document.querySelectorAll(".filter").forEach(button=>button.classList.remove("active"));
      filter.classList.add("active");
      activeCategory=filter.dataset.category;
      filterProducts();
    });
  });

  document.addEventListener("click",async event=>{
    const favorite=event.target.closest("[data-wishlist]");
    if(favorite){
      await authReady;
      if(!signedInUser){sessionStorage.setItem("buyfarm_return",location.pathname.split("/").pop()||"index.html");location.href="login.html";return;}
      const id=Number(favorite.dataset.wishlist),saved=wishlistIds.has(id);
      try{await api(`/api/wishlist${saved?`?productId=${id}`:""}`,saved?{method:"DELETE"}:{method:"POST",body:JSON.stringify({productId:id})});if(saved)wishlistIds.delete(id);else wishlistIds.add(id);document.querySelectorAll(`[data-wishlist="${id}"]`).forEach(button=>setWishlistButton(button,!saved));if(location.pathname.endsWith("wishlist.html")&&saved){const grid=document.getElementById("wishlistProducts");grid?.querySelector(`[data-wishlist="${id}"]`)?.closest(".product-card")?.remove();const empty=document.getElementById("wishlistEmpty");if(grid&&!grid.children.length){grid.hidden=true;if(empty)empty.hidden=false;}}toast(saved?"Removed from your wishlist":"Saved to your wishlist");}catch(error){toast(error.message);}
      return;
    }
    if(event.target.closest("#logoutButton")){
      try{await api("/api/auth/logout",{method:"POST",body:"{}"});signedInUser=null;wishlistIds.clear();sessionStorage.removeItem(ownerKeyStorageKey);document.querySelectorAll("[data-wishlist]").forEach(button=>setWishlistButton(button,false));updateAccountLinks();toast("You’re signed out");if(["account.html","orders.html","wishlist.html","admin.html"].includes(location.pathname.split("/").pop()))location.href="index.html";}catch(error){toast(error.message);}return;
    }
    const add=event.target.closest("[data-add]");
    if(add){
      await authReady;
      const product=products.find(item=>item.id===Number(add.dataset.add));
      if(!product)return;
      const items=cart();
      const existing=items.find(item=>item.id===product.id||item.name===product.name);
      if(existing){if(existing.quantity>=50){toast("You can order up to 50 units of each product.");return;}Object.assign(existing,product,{quantity:(existing.quantity||1)+1});}else items.push({...product,quantity:1});
      saveCart(items);renderCart();
      if(!signedInUser&&accountServiceError){toast("Account storage is unavailable right now. Your cart is saved; try adding this item again in a moment.");return;}
      if(!signedInUser){sessionStorage.setItem("buyfarm_return",location.pathname.split("/").pop()||"index.html");location.href="login.html";return;}
      toast(`${product.name} added to cart`);
    }
    const quantity=event.target.closest("[data-quantity]");
    if(quantity){
      const id=Number(quantity.dataset.id);
      const items=cart();
      const item=items.find(entry=>entry.id===id);
      if(!item)return;
      if(Number(quantity.dataset.quantity)>0&&item.quantity>=50){toast("You can order up to 50 units of each product.");return;}
      item.quantity+=Number(quantity.dataset.quantity);
      const updated=item.quantity>0?items:items.filter(entry=>entry.id!==id);
      saveCart(updated);renderCart();
    }
    if(event.target.closest("#cartButton")){const panel=document.getElementById("cartBackdrop");if(panel)panel.hidden=false;}
  });
  const renderCart=()=>{
    const items=cart();
    const subtotal=items.reduce((sum,item)=>sum+item.price*item.quantity,0);
    const countElement=document.getElementById("cartCount");
    if(countElement)countElement.textContent=items.reduce((sum,item)=>sum+item.quantity,0);
    const markup=items.length?items.map(item=>`
      <article class="cart-item">
        <div class="cart-thumb"><img src="${escapeHtml(item.image||productFallback(item))}" data-fallback="${escapeHtml(productFallback(item))}" alt="${escapeHtml(item.name)}" loading="lazy"></div>
        <div><h3>${escapeHtml(item.name)}</h3><strong>${money(item.price)} <small>per ${escapeHtml(item.unit||"item")}</small></strong></div>
        <div class="quantity">
          <button type="button" data-quantity="-1" data-id="${Number(item.id)}" aria-label="Decrease ${escapeHtml(item.name)} quantity">−</button>
          <span>${item.quantity}</span>
          <button type="button" data-quantity="1" data-id="${Number(item.id)}" aria-label="Increase ${escapeHtml(item.name)} quantity" ${item.quantity>=50?"disabled":""}>+</button>
        </div>
        <strong class="cart-item-subtotal">${money(item.price*item.quantity)}</strong>
      </article>`).join(""):'<div class="empty-cart cart-page-empty"><span>🧺</span><strong>Your basket is waiting for its first fresh pick.</strong><a class="button primary" href="products.html">Browse produce</a></div>';
    const target=document.getElementById("cartItems"),fullTarget=document.getElementById("cartPageItems");
    if(target)target.innerHTML=items.length?markup:'<p class="empty-cart">Your cart is empty.</p>';
    if(fullTarget)fullTarget.innerHTML=markup;
    document.querySelectorAll("#cartItems img[data-fallback],#cartPageItems img[data-fallback]").forEach(image=>image.addEventListener("error",()=>{image.src=image.dataset.fallback;image.removeAttribute("data-fallback");},{once:true}));
    const total=document.getElementById("cartTotal");
    if(total)total.textContent=money(subtotal);
    const fullCount=document.getElementById("cartPageCount");
    if(fullCount)fullCount.textContent=`${items.reduce((sum,item)=>sum+item.quantity,0)} item${items.reduce((sum,item)=>sum+item.quantity,0)===1?"":"s"}`;
    const fullSubtotal=document.getElementById("cartPageSubtotal"),fullTotal=document.getElementById("cartPageTotal"),proceed=document.getElementById("cartProceedButton"),drawerCheckout=document.getElementById("checkoutButton");
    if(fullSubtotal)fullSubtotal.textContent=money(subtotal);
    if(fullTotal)fullTotal.textContent=money(subtotal);
    if(proceed)proceed.disabled=!items.length;
    if(drawerCheckout)drawerCheckout.disabled=!items.length;
    window.dispatchEvent(new Event("buyfarm:cart-changed"));
  };
  renderCart();

  let deliveryOptions=[];
  function renderCheckoutSummary(){
    const target=document.getElementById("checkoutLineItems");
    if(!target)return;
    const items=cart(),delivery=read(keys.delivery,{}),speed=(document.querySelector('[name="speed"]:checked')?.value||delivery.speed||"standard").toLowerCase();
    const option=deliveryOptions.find(item=>item.id===String(speed).toLowerCase());
    const fee=option?Number(option.fee):Number(delivery.deliveryFee||0);
    target.innerHTML=(items.length?items.map(item=>`<div class="checkout-line"><span>${escapeHtml(item.name)} <small>× ${Number(item.quantity)||0}</small></span><strong>${money(item.price*item.quantity)}</strong></div>`).join(""):'<div class="empty-cart">Your basket is empty. <a href="products.html">Shop fresh produce</a>.</div>')+`<div class="checkout-line delivery-fee-line"><span>${speed==="express"?"Express":"Standard"} delivery <small>${escapeHtml(option?.eta||delivery.eta||"Estimate confirmed after checkout")}</small></span><strong>${fee?money(fee):"Free"}</strong></div>`;
    const total=document.getElementById("checkoutGrandTotal");
    if(total)total.textContent=money(items.reduce((sum,item)=>sum+item.price*item.quantity,0)+fee);
  }
  function renderDeliveryTotal(){
    const total=document.getElementById("deliveryOrderTotal"),speed=document.querySelector('[name="speed"]:checked')?.value||"standard",option=deliveryOptions.find(item=>item.id===speed);
    if(total)total.textContent=money(cart().reduce((sum,item)=>sum+item.price*item.quantity,0)+(option?.fee||0));
  }
  renderCheckoutSummary();

  const checkoutLineItems=document.getElementById("checkoutLineItems");
  if(checkoutLineItems)renderCheckoutSummary();

  const backdrop=document.getElementById("cartBackdrop");
  if(backdrop)backdrop.addEventListener("click",event=>{if(event.target===backdrop)backdrop.hidden=true;});
  document.querySelectorAll("[data-close-cart]").forEach(button=>button.addEventListener("click",()=>{document.getElementById("cartBackdrop").hidden=true;}));

  const checkout=document.getElementById("checkoutButton");
  if(checkout)checkout.addEventListener("click",()=>{
    if(!cart().length){toast("Add a product to your cart first");return;}
    document.getElementById("cartBackdrop").hidden=true;
    window.location.href="cart.html?checkout=1";
  });

  const contactForm=document.getElementById("contactForm");
  if(contactForm)contactForm.addEventListener("submit",async event=>{event.preventDefault();const data=new FormData(contactForm),submit=contactForm.querySelector('[type="submit"]');if(submit)submit.disabled=true;try{const result=await api("/api/contact",{method:"POST",body:JSON.stringify({name:data.get("name"),email:data.get("email"),message:data.get("message")})});contactForm.reset();toast(`Message saved · reference ${result.reference}`);}catch(error){toast(error.message);}finally{if(submit)submit.disabled=false;}});

  const deliveryForm=document.getElementById("deliveryForm");
  if(deliveryForm){
    const savedContainer=document.getElementById("savedAddresses");
    const savedDelivery=read(keys.delivery,null);
    if(savedDelivery){
      deliveryForm.querySelector('[name="name"]').value=savedDelivery.name||"";
      deliveryForm.querySelector('[name="phone"]').value=savedDelivery.phone||"";
      deliveryForm.querySelector('[name="address"]').value=savedDelivery.address||"";
      deliveryForm.querySelector('[name="pincode"]').value=savedDelivery.pincode||"";
      const selected=[...deliveryForm.querySelectorAll('[name="speed"]')].find(input=>input.value===String(savedDelivery.speed||"standard").toLowerCase());
      if(selected)selected.checked=true;
    }
    const updateDeliveryTotal=()=>{
      const selected=deliveryForm.querySelector('[name="speed"]:checked'),option=deliveryOptions.find(item=>item.id===selected?.value),total=document.getElementById("deliveryOrderTotal");
      if(total)total.textContent=money(cart().reduce((sum,item)=>sum+item.price*item.quantity,0)+(option?.fee||0));
      renderCheckoutSummary();
    };
    const continueButton=deliveryForm.querySelector('[type="submit"]');if(continueButton)continueButton.disabled=true;
    api("/api/delivery-options").then(({options=[]})=>{
      deliveryOptions=options;
      for(const card of deliveryForm.querySelectorAll(".delivery-option")){
        const option=options.find(item=>item.id===card.dataset.option),input=card.querySelector("input"),detail=card.querySelector("[data-option-detail]");
        if(!option||!input)continue;
        input.disabled=!option.enabled;
        card.classList.toggle("is-disabled",!option.enabled);
        if(detail)detail.textContent=`${option.fee?money(option.fee):"Free"} · ${option.eta}`;
      }
      for(const id of ["standard","express"]){
        const option=options.find(item=>item.id===id),summary=document.querySelector(`[data-delivery-estimate="${id}"]`);
        if(summary&&option)summary.textContent=`${option.label}: ${option.fee?money(option.fee):"Free"} · ${option.eta}${option.enabled?"":" · Unavailable"}`;
      }
      if(!options.some(item=>item.id===deliveryForm.querySelector('[name="speed"]:checked')?.value&&item.enabled)){
        const first=options.find(item=>item.enabled);if(first)deliveryForm.querySelector(`[name="speed"][value="${first.id}"]`).checked=true;
      }
      deliveryForm.querySelectorAll(".delivery-option").forEach(card=>card.classList.toggle("is-selected",card.querySelector("input")?.checked));
      const optionsStatus=document.getElementById("deliveryOptionsStatus"),continueButton=deliveryForm.querySelector('[type="submit"]');
      if(optionsStatus)optionsStatus.textContent=options.some(item=>item.enabled)?"":"Delivery options are temporarily unavailable. Please reload and try again.";
      if(continueButton)continueButton.disabled=!options.some(item=>item.enabled);
      updateDeliveryTotal();
    }).catch(error=>{const status=document.getElementById("deliveryOptionsStatus");if(status)status.textContent=error.message;const submit=deliveryForm.querySelector('[type="submit"]');if(submit)submit.disabled=true;});
    deliveryForm.querySelectorAll('[name="speed"]').forEach(input=>input.addEventListener("change",()=>{
      deliveryForm.querySelectorAll(".delivery-option").forEach(card=>card.classList.toggle("is-selected",card.querySelector("input")?.checked));
      updateDeliveryTotal();
    }));
    deliveryForm.querySelectorAll(".delivery-option").forEach(card=>card.classList.toggle("is-selected",card.querySelector("input")?.checked));
    updateDeliveryTotal();
    const paintAddresses=addresses=>{
      if(!savedContainer)return;
      savedContainer.replaceChildren();
      if(!addresses.length){const empty=document.createElement("p");empty.className="muted";empty.textContent="Saved addresses will appear here after you sign in.";savedContainer.append(empty);return;}
      addresses.forEach(address=>{const button=document.createElement("button");button.className="saved-address";button.type="button";button.textContent=`${address.label||"Saved"} · ${address.pincode}`;button.addEventListener("click",()=>{deliveryForm.querySelector('[name="name"]').value=address.name||"";deliveryForm.querySelector('[name="phone"]').value=address.phone||"";deliveryForm.querySelector('[name="address"]').value=address.address||"";deliveryForm.querySelector('[name="pincode"]').value=address.pincode||"";toast("Saved address loaded");});savedContainer.append(button);});
    };
    authReady.then(async()=>{if(!signedInUser)return;try{paintAddresses((await api("/api/addresses")).addresses);}catch(error){toast(error.message);}});
    const locationButton=document.getElementById("locationButton");
    if(locationButton&&navigator.geolocation){
      locationButton.addEventListener("click",()=>{
        const status=document.getElementById("locationStatus");
        locationButton.disabled=true;
        if(status)status.textContent="Getting your location…";
        navigator.geolocation.getCurrentPosition(async position=>{
          if(status)status.textContent="Looking up the street address…";
          try{
            const result=await api("/api/location/reverse",{method:"POST",body:JSON.stringify({lat:position.coords.latitude,lon:position.coords.longitude})});
            const address=deliveryForm.querySelector('[name="address"]');
            if(address)address.value=result.address;
            if(result.pincode)deliveryForm.querySelector('[name="pincode"]').value=result.pincode;
            if(status)status.textContent="Address added. Please check it before continuing.";
            toast("Delivery address filled in");
          }catch(error){if(status)status.textContent=error.message;}
          finally{locationButton.disabled=false;}
        },()=>{if(status)status.textContent="Location permission was not available. Enter your address manually.";locationButton.disabled=false;},{enableHighAccuracy:true,timeout:10000,maximumAge:120000});
      });
    }else if(locationButton){locationButton.disabled=true;const status=document.getElementById("locationStatus");if(status)status.textContent="Your browser does not support location. Enter the address manually.";}
    deliveryForm.addEventListener("submit",async event=>{
    event.preventDefault();
    if(!cart().length){toast("Your cart is empty. Add products before checkout.");window.location.href="products.html";return;}
    await authReady;
    if(!signedInUser){
      toast("Sign in required before payment");
      sessionStorage.setItem("buyfarm_return","cart.html");
      setTimeout(()=>{      window.location.href="login.html";},350);
      return;
    }
    const data=new FormData(deliveryForm);
    const speed=String(data.get("speed")||"standard"),option=deliveryOptions.find(item=>item.id===speed);
    if(!option||!option.enabled){toast("Choose an available delivery option.");return;}
    const delivery={name:String(data.get("name")||"").trim(),phone:String(data.get("phone")||"").trim(),address:String(data.get("address")||"").trim(),pincode:String(data.get("pincode")||"").trim(),speed,deliveryFee:option.fee,eta:option.eta};
    if(!delivery.name||!/^\d{10}$/.test(delivery.phone)||delivery.address.length<5||!/^\d{6}$/.test(delivery.pincode)){toast("Complete valid delivery details");return;}
    const saveAddress=deliveryForm.querySelector('[name="saveAddress"]')?.checked;
    if(saveAddress){try{await api("/api/addresses",{method:"POST",body:JSON.stringify({name:delivery.name,phone:delivery.phone,address:delivery.address,pincode:delivery.pincode,label:"Delivery"})});}catch(error){toast(error.message);return;}}
    write(keys.delivery,delivery);window.location.href="cart.html?checkout=1";
    });
  }

  const cartPage=document.getElementById("cartPage");
  if(cartPage){
    const dialog=document.getElementById("cartAddressDialog"),savedStage=document.getElementById("savedAddressStage"),newStage=document.getElementById("newAddressStage"),choices=document.getElementById("cartAddressChoices"),newAddressForm=document.getElementById("cartNewAddressForm"),checkoutDetails=document.getElementById("cartCheckoutDetails"),proceedButton=document.getElementById("cartProceedButton");
    const placeOrderButton=document.getElementById("cartPlaceOrder");
    let savedAddresses=[],selectedDelivery=null,cartDeliveryOptions=[];
    const updateFullCartSummary=()=>{
      const subtotal=cart().reduce((sum,item)=>sum+item.price*item.quantity,0),speed=document.querySelector('[name="cartSpeed"]:checked')?.value||"standard",option=cartDeliveryOptions.find(item=>item.id===speed),deliveryFee=selectedDelivery&&option?Number(option.fee)||0:0;
      const subtotalNode=document.getElementById("cartPageSubtotal"),feeNode=document.getElementById("cartPageDeliveryFee"),totalNode=document.getElementById("cartPageTotal");
      if(subtotalNode)subtotalNode.textContent=money(subtotal);
      if(feeNode)feeNode.textContent=selectedDelivery?(deliveryFee?money(deliveryFee):"Free"):"Choose address";
      if(totalNode)totalNode.textContent=money(subtotal+deliveryFee);
    };
    window.addEventListener("buyfarm:cart-changed",updateFullCartSummary);
    const chooseDeliveryAddress=address=>{
      const prior=read(keys.delivery,null),candidate=String(prior?.speed||"standard").toLowerCase(),speed=["standard","express"].includes(candidate)?candidate:"standard";
      selectedDelivery={name:String(address.name||signedInUser?.full_name||"").trim(),phone:String(address.phone||"").replace(/\D/g,""),address:String(address.address||"").trim(),pincode:String(address.pincode||"").trim(),speed};
      document.getElementById("chosenAddressName").textContent=selectedDelivery.name;
      document.getElementById("chosenAddressText").textContent=`${selectedDelivery.address}, ${selectedDelivery.pincode}`;
      document.getElementById("chosenAddressPhone").textContent=selectedDelivery.phone;
      checkoutDetails.hidden=false;proceedButton.hidden=true;
      const speedInput=document.querySelector(`[name="cartSpeed"][value="${speed}"]`);if(speedInput&&!speedInput.disabled)speedInput.checked=true;
      dialog.close();updateFullCartSummary();
    };
    const showNewAddressForm=()=>{
      savedStage.hidden=true;newStage.hidden=false;
      if(signedInUser&&!newAddressForm.elements.name.value)newAddressForm.elements.name.value=signedInUser.full_name;
      newAddressForm.elements.name.focus();
    };
    const paintAddressChoices=()=>{
      choices.replaceChildren();
      if(!savedAddresses.length){const empty=document.createElement("p");empty.className="cart-address-empty";empty.textContent="You have no saved addresses yet. Add one for this delivery.";choices.append(empty);return;}
      for(const address of savedAddresses){
        const button=document.createElement("button"),name=document.createElement("strong"),line=document.createElement("span"),phone=document.createElement("small"),action=document.createElement("span");
        button.type="button";button.className="cart-address-choice";name.textContent=address.name||signedInUser.full_name;line.textContent=`${address.address}, ${address.pincode}`;phone.textContent=address.phone;action.className="cart-address-choice-action";action.textContent="Use this address →";
        button.append(name,line,phone,action);button.addEventListener("click",()=>chooseDeliveryAddress(address));choices.append(button);
      }
    };
    const openAddressChooser=async()=>{
      if(!cart().length){toast("Your cart is empty. Add products before checkout.");return;}
      await authReady;
      if(!signedInUser){sessionStorage.setItem("buyfarm_return","cart.html");location.href="login.html";return;}
      try{savedAddresses=(await api("/api/addresses")).addresses||[];paintAddressChoices();savedStage.hidden=false;newStage.hidden=true;dialog.showModal();}
      catch(error){toast(error.message);}
    };
    proceedButton?.addEventListener("click",openAddressChooser);
    document.getElementById("changeAddressButton")?.addEventListener("click",openAddressChooser);
    document.getElementById("addAddressButton")?.addEventListener("click",showNewAddressForm);
    document.getElementById("backToSavedAddresses")?.addEventListener("click",()=>{newStage.hidden=true;savedStage.hidden=false;});
    document.getElementById("closeAddressDialog")?.addEventListener("click",()=>dialog.close());
    dialog.addEventListener("click",event=>{if(event.target===dialog)dialog.close();});
    newAddressForm?.addEventListener("submit",async event=>{
      event.preventDefault();await authReady;
      if(!signedInUser){sessionStorage.setItem("buyfarm_return","cart.html");location.href="login.html";return;}
      const data=new FormData(newAddressForm),draft={name:String(data.get("name")||"").trim(),phone:String(data.get("phone")||"").replace(/\D/g,""),address:String(data.get("address")||"").trim().replace(/\s+/g," "),pincode:String(data.get("pincode")||"").trim()};
      if(draft.name.length<2||!/^\d{10}$/.test(draft.phone)||draft.address.length<5||!/^\d{6}$/.test(draft.pincode)){toast("Enter a name, valid 10-digit phone, address, and 6-digit pincode.");return;}
      const saveAddress=newAddressForm.elements.saveAddress.checked;
      if(saveAddress){
        const saveButton=newAddressForm.querySelector('[type="submit"]');saveButton.disabled=true;
        try{const result=await api("/api/addresses",{method:"POST",body:JSON.stringify({...draft,name:signedInUser.full_name,label:"Home"})});savedAddresses=[result.address,...savedAddresses.filter(item=>item.id!==result.address.id)];toast(result.alreadySaved?"That address was already saved. We’ll use it again.":"Address saved to your account.");}
        catch(error){toast(error.message);saveButton.disabled=false;return;}
        finally{saveButton.disabled=false;}
      }
      chooseDeliveryAddress(draft);
    });
    const locationButton=document.getElementById("cartLocationButton");
    locationButton?.addEventListener("click",()=>{
      const status=document.getElementById("cartLocationStatus");
      if(!navigator.geolocation){if(status)status.textContent="Location is not supported here. Enter your address manually.";return;}
      locationButton.disabled=true;if(status)status.textContent="Getting your location…";
      navigator.geolocation.getCurrentPosition(async position=>{
        try{if(status)status.textContent="Looking up the street address…";const result=await api("/api/location/reverse",{method:"POST",body:JSON.stringify({lat:position.coords.latitude,lon:position.coords.longitude})});newAddressForm.elements.address.value=result.address;if(result.pincode)newAddressForm.elements.pincode.value=result.pincode;if(status)status.textContent="Address filled in. Please check it before continuing.";}
        catch(error){if(status)status.textContent=error.message;}
        finally{locationButton.disabled=false;}
      },()=>{if(status)status.textContent="Location permission was not available. Enter your address manually.";locationButton.disabled=false;},{enableHighAccuracy:true,timeout:10000,maximumAge:120000});
    });
    api("/api/delivery-options").then(({options=[]})=>{
      cartDeliveryOptions=options;
      for(const option of options){const input=document.querySelector(`[name="cartSpeed"][value="${option.id}"]`),detail=document.querySelector(`[data-cart-option-detail="${option.id}"]`),card=document.querySelector(`[data-cart-option="${option.id}"]`);if(input){input.disabled=!option.enabled;if(detail)detail.textContent=`${option.fee?money(option.fee):"Free"} · ${option.eta}`;if(card)card.classList.toggle("is-disabled",!option.enabled);}}
      const selected=document.querySelector('[name="cartSpeed"]:checked');if(!selected||selected.disabled){const available=options.find(option=>option.enabled);if(available){const next=document.querySelector(`[name="cartSpeed"][value="${available.id}"]`);if(next)next.checked=true;}}
      document.querySelectorAll('[name="cartSpeed"]').forEach(input=>input.addEventListener("change",updateFullCartSummary));updateFullCartSummary();
    }).catch(error=>{toast(error.message);if(placeOrderButton)placeOrderButton.disabled=true;});
    placeOrderButton?.addEventListener("click",async()=>{
      if(!selectedDelivery){await openAddressChooser();return;}
      await authReady;if(!signedInUser){sessionStorage.setItem("buyfarm_return","cart.html");location.href="login.html";return;}
      if(!cart().length){toast("Your cart is empty. Add products before placing an order.");return;}
      const speed=document.querySelector('[name="cartSpeed"]:checked')?.value||"standard",option=cartDeliveryOptions.find(item=>item.id===speed);
      if(!option||!option.enabled){toast("Choose an available delivery option.");return;}
      const delivery={...selectedDelivery,speed,deliveryFee:Number(option.fee)||0,eta:option.eta};
      placeOrderButton.disabled=true;placeOrderButton.textContent="Placing your order…";
      try{const result=await api("/api/orders",{method:"POST",body:JSON.stringify({payment:"Cash on Delivery",delivery,items:cart().map(({id,quantity})=>({id,quantity}))})});saveCart([]);write(keys.delivery,null);location.href=`payend.html?order=${encodeURIComponent(result.order.id)}`;}
      catch(error){toast(error.message);placeOrderButton.disabled=false;placeOrderButton.innerHTML="Place my order <span>→</span>";}
    });
    updateFullCartSummary();
    if(new URLSearchParams(location.search).get("checkout")==="1")authReady.then(()=>openAddressChooser());
  }

  const loginForm=document.getElementById("loginForm");
  if(loginForm)loginForm.addEventListener("submit",async event=>{
    event.preventDefault();
    const data=new FormData(loginForm);
    const email=String(data.get("email")||"").trim();
    const password=String(data.get("password")||"");
    const submit=loginForm.querySelector('[type="submit"]');
    if(submit)submit.disabled=true;
    try{const result=await api("/api/auth/login",{method:"POST",body:JSON.stringify({email,password})});signedInUser={...result.user,is_admin:Boolean(result.isAdmin)};if(signedInUser.is_admin)sessionStorage.removeItem(ownerKeyStorageKey);updateAccountLinks();document.getElementById("signinSuccess")?.removeAttribute("hidden");toast(signedInUser.is_admin?"Welcome back. Opening the owner dashboard…":"Welcome back to BuyFarm");setTimeout(()=>{location.href=authenticatedReturnPage();},500);}catch(error){if(error.status===401){const target=new URL("register.html",location.href);if(email)target.searchParams.set("email",email);showAccountStatus("We couldn’t sign you in. Check your details, or create an account if you’re new here.","Create an account",target.href);}else toast(error.message);if(submit)submit.disabled=false;}
  });

  const registerForm=document.getElementById("registerForm");
  if(registerForm){
    const password=registerForm.elements.password;
    const strength=registerForm.querySelector("[data-password-strength]");
    password?.addEventListener("input",()=>{const score=(password.value.length>=10)+( /[A-Z]/.test(password.value) && /[a-z]/.test(password.value)) + /[0-9\W]/.test(password.value);registerForm.querySelectorAll(".password-meter i").forEach((bar,index)=>bar.classList.toggle("filled",index<score));if(strength)strength.textContent=score>=3?"Strong password":score===2?"Good start — add another character type":"Use 10 or more characters";});
    registerForm.addEventListener("submit",async event=>{
      event.preventDefault();const data=new FormData(registerForm);const name=String(data.get("name")||"").trim(),email=String(data.get("email")||"").trim(),secret=String(data.get("password")||""),confirm=String(data.get("confirmPassword")||"");
      if(secret!==confirm){toast("Your passwords do not match.");registerForm.elements.confirmPassword.focus();return;}
      const submit=registerForm.querySelector('[type="submit"]');if(submit)submit.disabled=true;
      try{const result=await api("/api/auth/register",{method:"POST",body:JSON.stringify({name,email,password:secret})});signedInUser={...result.user,is_admin:Boolean(result.isAdmin)};if(signedInUser.is_admin)sessionStorage.removeItem(ownerKeyStorageKey);updateAccountLinks();toast(result.isAdmin?"Owner account ready. Opening the dashboard…":"Your BuyFarm account is ready");setTimeout(()=>{location.href=authenticatedReturnPage();},500);}catch(error){if(error.status===409){const target=new URL("login.html",location.href);target.searchParams.set("email",email);showAccountStatus(error.message,"Sign in instead",target.href);}else toast(error.message);if(submit)submit.disabled=false;}
    });
  }
  document.querySelectorAll("[data-toggle-password]").forEach(button=>button.addEventListener("click",()=>{const input=button.closest(".password-field")?.querySelector("input");if(!input)return;const reveal=input.type==="password";input.type=reveal?"text":"password";button.textContent=reveal?"Hide":"Show";button.setAttribute("aria-label",`${reveal?"Hide":"Show"} password`);}));

  const paymentForm=document.getElementById("paymentForm");
  if(paymentForm)paymentForm.addEventListener("submit",async event=>{
    event.preventDefault();
    if(!cart().length){toast("Your cart is empty. Add products before placing an order.");return;}
    if(!read(keys.delivery,null)){toast("Choose your delivery address first.");window.location.href="cart.html?checkout=1";return;}
    await authReady;
    if(!signedInUser){sessionStorage.setItem("buyfarm_return","cart.html");location.href="login.html";return;}
    const data=new FormData(paymentForm);
    const method=String(data.get("payment")||"");
    if(!method){toast("Select a payment method");return;}
    const submit=paymentForm.querySelector('[type="submit"]');if(submit)submit.disabled=true;
    try{const result=await api("/api/orders",{method:"POST",body:JSON.stringify({payment:method,delivery:read(keys.delivery,null),items:cart().map(({id,quantity})=>({id,quantity}))})});saveCart([]);write(keys.delivery,null);location.href=`payend.html?order=${encodeURIComponent(result.order.id)}`;}catch(error){toast(error.message);if(submit)submit.disabled=false;}
  });
  if(location.pathname.endsWith("payment.html")){
    api("/api/delivery-options").then(({options=[]})=>{
      deliveryOptions=options;
      const delivery=read(keys.delivery,{}),option=options.find(item=>item.id===String(delivery.speed||"standard").toLowerCase());
      if(option){delivery.deliveryFee=option.fee;delivery.eta=option.eta;write(keys.delivery,delivery);}
      renderCheckoutSummary();
    }).catch(error=>toast(error.message));
  }

  const ordersTarget=document.getElementById("ordersList");
  if(ordersTarget){
    const steps=["Placed","Confirmed","Preparing","Out for delivery","Delivered"];
    const textNode=(tag,className,text)=>{const node=document.createElement(tag);node.className=className;node.textContent=text;return node;};
    const paintOrders=(orders,reviews=[])=>{
      ordersTarget.replaceChildren();
      if(!orders.length){const empty=document.createElement("div");empty.className="empty-state orders-empty";empty.innerHTML='<span>📦</span><h2>Your next favorite basket starts here.</h2><p>When you place an order, you’ll find its details and delivery address here.</p><a class="button primary" href="products.html">Shop the harvest</a>';ordersTarget.append(empty);return;}
      for(const order of orders){
        const card=document.createElement("article");card.className="order-card order-detail-card";
        const head=document.createElement("div");head.className="order-card-head";
        const title=textNode("strong","order-reference",`Order ${String(order.id).slice(0,8).toUpperCase()}`);
        const items=Array.isArray(order.items)?order.items:[],date=new Date(order.created_at).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
        const summary=textNode("p","order-card-summary",`${items.reduce((sum,item)=>sum+(Number(item.quantity)||0),0)} items · ${date} · ${money(order.total)}`);
        const chip=textNode("span",`order-status ${order.status==="Cancelled"?"is-cancelled":""}`,order.status);
        const details=document.createElement("div");details.append(title,summary);head.append(details,chip);card.append(head);
        const index=steps.indexOf(order.status),progress=document.createElement("section");progress.className=`order-tracking${index<0?" is-cancelled":""}`;progress.setAttribute("aria-label",`Order status: ${order.status}`);
        if(index>=0){
          const percent=index/(steps.length-1)*100;progress.setAttribute("role","progressbar");progress.setAttribute("aria-valuemin","0");progress.setAttribute("aria-valuemax","100");progress.setAttribute("aria-valuenow",String(Math.round(percent)));progress.setAttribute("aria-valuetext",order.status);
          const rail=document.createElement("div");rail.className="order-progress-rail";const fill=document.createElement("span");fill.className="order-progress-fill";fill.style.width=`${percent}%`;rail.append(fill);progress.append(rail);
          const stageList=document.createElement("ol");stageList.className="order-progress-steps";
          steps.forEach((step,stepIndex)=>{const stage=document.createElement("li");stage.className=stepIndex<index?"is-complete":stepIndex===index?"is-current":"";const dot=document.createElement("span");dot.className="order-progress-dot";dot.setAttribute("aria-hidden","true");const label=textNode("span","",step);stage.append(dot,label);stageList.append(stage);});progress.append(stageList);
        }else{progress.append(textNode("p","order-cancelled-note","This order was cancelled."));}
        card.append(progress);
        const orderContents=document.createElement("div");orderContents.className="customer-order-details";
        const basket=document.createElement("ul");basket.className="customer-order-items";items.forEach(item=>basket.append(textNode("li","customer-order-item",`${item.name} × ${item.quantity} · ${money((Number(item.price)||0)*(Number(item.quantity)||0))}`)));
        const delivery=order.delivery||{};const deliveryText=textNode("p","customer-order-delivery",`${delivery.speed||"Delivery"}${delivery.eta?` · ${delivery.eta}`:""}${delivery.address?` · ${delivery.address}, ${delivery.pincode||""}`:""}`);
        orderContents.append(basket,deliveryText);card.append(orderContents);ordersTarget.append(card);
        if(order.status==="Delivered"){
          const prior=reviews.find(review=>String(review.order_id)===String(order.id));
          const reviewPanel=document.createElement("section");reviewPanel.className="order-review-panel";
          if(prior){
            reviewPanel.append(textNode("strong","order-review-thanks","Thanks for reviewing this order"));
            if(prior.comment)reviewPanel.append(textNode("p","order-review-comment",prior.comment));
            const savedRatings=document.createElement("ul");savedRatings.className="order-review-saved-ratings";
            (prior.ratings||[]).forEach(rating=>savedRatings.append(textNode("li","",`${items.find(item=>Number(item.id)===Number(rating.product_id))?.name||"Product"} · ${"★".repeat(Number(rating.rating)||0)}${"☆".repeat(5-(Number(rating.rating)||0))}`)));
            if(savedRatings.children.length)reviewPanel.append(savedRatings);
          }else{
            reviewPanel.append(textNode("span","eyebrow","Delivered order review"),textNode("h3","","Rate each item, then leave one note for the whole order."));
            const form=document.createElement("form");form.className="order-review-form";form.dataset.orderReview=order.id;
            const ratingList=document.createElement("div");ratingList.className="order-review-rating-list";
            items.forEach(item=>{
              const label=textNode("label","order-review-rating-row",`${item.name} · ${item.quantity} item${Number(item.quantity)===1?"":"s"}`),rating=document.createElement("select");rating.required=true;rating.dataset.ratingProduct=String(item.id);rating.setAttribute("aria-label",`Your rating for ${item.name}`);
              for(const [value,text] of [["","Choose a rating"],["5","★★★★★ · Loved it"],["4","★★★★ · Great"],["3","★★★ · Good"],["2","★★ · Fair"],["1","★ · Needs improvement"]])rating.add(new Option(text,value));
              label.append(rating);ratingList.append(label);
            });
            const commentLabel=textNode("label","order-review-comment-label","Your note for the whole order · optional"),comment=document.createElement("textarea");comment.name="comment";comment.maxLength=1000;comment.rows=3;comment.placeholder="Tell us how the complete order was.";commentLabel.append(comment);
            const submit=textNode("button","button secondary","Submit order review once");submit.type="submit";form.append(ratingList,commentLabel,submit);reviewPanel.append(form);
            form.addEventListener("submit",async event=>{
              event.preventDefault();const ratings=[...form.querySelectorAll("[data-rating-product]")].map(rating=>({productId:Number(rating.dataset.ratingProduct),rating:Number(rating.value)}));
              if(ratings.some(rating=>!rating.rating)){toast("Please rate every item in this order before submitting.");return;}
              submit.disabled=true;submit.textContent="Saving your review…";
              try{
                const saved=await api(`/api/orders/${encodeURIComponent(order.id)}/reviews`,{method:"POST",body:JSON.stringify({ratings,comment:comment.value})});
                for(const productRating of saved.products||[]){const product=products.find(entry=>entry.id===Number(productRating.id));if(product)Object.assign(product,{rating:productRating.rating,reviewCount:productRating.reviewCount});}
                const refreshed=await api("/api/orders");paintOrders(refreshed.orders||[],refreshed.reviews||[]);toast("Thanks — your order review was saved.");
              }catch(error){toast(error.message);if(error.status===409){const refreshed=await api("/api/orders").catch(()=>null);if(refreshed)paintOrders(refreshed.orders||[],refreshed.reviews||[]);}else{submit.disabled=false;submit.textContent="Submit order review once";}}
            });
          }
          card.append(reviewPanel);
        }
      }
    };
    const refreshOrders=async()=>{
      await authReady;if(!signedInUser){sessionStorage.setItem("buyfarm_return","orders.html");location.replace("login.html");return;}
      try{const {orders,reviews=[]}=await api("/api/orders");paintOrders(orders,reviews);}catch(error){ordersTarget.replaceChildren(textNode("div","empty-state",error.message));}
    };
    refreshOrders();
    window.setInterval(()=>{if(document.visibilityState==="visible")refreshOrders();},20000);
  }

  const accountName=document.getElementById("accountName"),accountEmail=document.getElementById("accountEmail"),accountAddresses=document.getElementById("accountAddresses");
  if(accountName||accountEmail||accountAddresses){
    (async()=>{await authReady;if(!signedInUser){sessionStorage.setItem("buyfarm_return","account.html");location.replace("login.html");return;}if(accountName)accountName.textContent=signedInUser.full_name.split(/\s+/)[0];if(accountEmail)accountEmail.textContent=signedInUser.email;try{const result=await api("/api/addresses");if(accountAddresses)paintAddressBook(accountAddresses,result.addresses);}catch(error){if(accountAddresses)accountAddresses.textContent=error.message;}})();
  }
  const paintAddressBook=(container,addresses)=>{
    container.replaceChildren();
    if(!addresses.length){const empty=document.createElement("article");empty.className="address-book-card address-empty";empty.innerHTML='<span class="account-icon">📍</span><strong>No saved delivery places yet</strong><small>Add an address below to make checkout quicker.</small>';container.append(empty);return;}
    addresses.forEach(address=>{const card=document.createElement("article");card.className="address-book-card";const label=document.createElement("span"),name=document.createElement("strong"),line=document.createElement("p"),phone=document.createElement("small"),remove=document.createElement("button");label.className="address-label";label.textContent=address.label||"Saved";name.textContent=address.name;line.textContent=`${address.address}, ${address.pincode}`;phone.textContent=address.phone;remove.type="button";remove.className="address-remove";remove.textContent="Remove";remove.addEventListener("click",async()=>{try{await api(`/api/addresses/${encodeURIComponent(address.id)}`,{method:"DELETE"});const updated=await api("/api/addresses");paintAddressBook(container,updated.addresses);toast("Address removed");}catch(error){toast(error.message);}});card.append(label,name,line,phone,remove);container.append(card);});
  };
  const accountAddressForm=document.getElementById("accountAddressForm");
  if(accountAddressForm){
    const nameField=accountAddressForm.elements.name;nameField.readOnly=true;
    authReady.then(()=>{if(signedInUser)nameField.value=signedInUser.full_name;});
    accountAddressForm.addEventListener("submit",async event=>{event.preventDefault();await authReady;if(!signedInUser){location.href="login.html";return;}const data=new FormData(accountAddressForm);try{const saved=await api("/api/addresses",{method:"POST",body:JSON.stringify({name:signedInUser.full_name,phone:data.get("phone"),address:data.get("address"),pincode:data.get("pincode"),label:data.get("label")})});const result=await api("/api/addresses");paintAddressBook(accountAddresses,result.addresses);accountAddressForm.reset();nameField.value=signedInUser.full_name;accountAddressForm.elements.label.value="Home";toast(saved.alreadySaved?"This address is already saved to your account.":"Delivery address saved under your name.");}catch(error){toast(error.message);}});
  }

  const wishlistTarget=document.getElementById("wishlistProducts");
  if(wishlistTarget){(async()=>{await authReady;if(!signedInUser){sessionStorage.setItem("buyfarm_return","wishlist.html");location.replace("login.html");return;}try{const result=await api("/api/wishlist");wishlistIds=new Set(result.productIds);const saved=products.filter(product=>wishlistIds.has(product.id));renderProducts("wishlistProducts",saved);const empty=document.getElementById("wishlistEmpty");if(empty)empty.hidden=saved.length>0;wishlistTarget.hidden=!saved.length;}catch(error){toast(error.message);}})();}

  if(window.location.pathname.endsWith("payend.html")){
    const params=new URLSearchParams(window.location.search);
    const heading=document.getElementById("confirmedOrder");
    const reference=document.getElementById("orderReference"),total=document.getElementById("orderTotal");
    if(params.get("order"))authReady.then(async()=>{if(!signedInUser){location.replace("login.html");return;}try{const {orders}=await api("/api/orders"),order=orders.find(item=>item.id===params.get("order"));if(!order){if(heading)heading.textContent="Your order is saved";if(reference)reference.textContent=params.get("order").slice(0,8).toUpperCase();return;}if(heading)heading.textContent="Your order is in!";if(reference)reference.textContent=order.id.slice(0,8).toUpperCase();if(total)total.textContent=money(order.total);}catch(error){if(reference)reference.textContent="Saved to your account";toast(error.message);}});
  }
})();
