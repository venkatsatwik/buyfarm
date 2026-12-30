(() => {
  "use strict";
  const keyName="buyfarm_owner_key";
  if(new URLSearchParams(location.search).get("oauth")==="success")sessionStorage.removeItem(keyName);
  const gate=document.getElementById("ownerGate"),dashboard=document.getElementById("ownerDashboard");
  const form=document.getElementById("ownerKeyForm"),errorTarget=document.getElementById("ownerGateError"),orderList=document.getElementById("ownerOrderList");
  const statusFilter=document.getElementById("ownerStatusFilter"),searchInput=document.getElementById("ownerSearch");
  const money=value=>`₹${Number(value||0).toLocaleString("en-IN")}`;
  const dateText=value=>new Date(value).toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit"});
  const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[char]));
  let ownerKey=sessionStorage.getItem(keyName)||"",orders=[],statuses=[],products=[],deliveryOptions=[],reviews=[],acceptingOrders=true,storeToggleSaving=false;
  let refreshTimer;

  function node(tag,className,text){const item=document.createElement(tag);if(className)item.className=className;if(text!==undefined)item.textContent=text;return item;}
  function notify(message){const target=document.getElementById("buyfarm-toast");if(!target)return;target.textContent=message;target.classList.add("show");clearTimeout(notify.timer);notify.timer=setTimeout(()=>target.classList.remove("show"),3000);}
  function showGate(message=""){gate.hidden=false;dashboard.hidden=true;errorTarget.textContent=message;}
  async function adminRequest(path,options={}){
    const requested=new URL(path,location.origin),url=new URL("/api/handler",location.origin);url.searchParams.set("__path",requested.pathname);requested.searchParams.forEach((value,key)=>url.searchParams.append(key,value));
    const response=await fetch(url,{credentials:"same-origin",...options,headers:{"Content-Type":"application/json","X-BuyFarm-Admin-Key":ownerKey,...(options.headers||{})}});
    const result=await response.json().catch(()=>({}));if(!response.ok){const error=new Error(result.error||"BuyFarm could not complete that request.");error.status=response.status;throw error;}return result;
  }
  function setTab(name){
    document.querySelectorAll("[data-owner-tab]").forEach(button=>{const selected=button.dataset.ownerTab===name;button.classList.toggle("is-active",selected);button.setAttribute("aria-selected",String(selected));});
    document.querySelectorAll("[data-owner-panel]").forEach(panel=>{panel.hidden=panel.dataset.ownerPanel!==name;});
  }
  function fillStatusOptions(){statusFilter.replaceChildren(new Option("All statuses","all"));statuses.forEach(status=>statusFilter.add(new Option(status,status)));}
  function paintStoreControl(){
    const card=document.getElementById("ownerStoreControl"),title=document.getElementById("ownerStoreTitle"),description=document.getElementById("ownerStoreDescription"),button=document.getElementById("ownerStoreToggle");
    if(!card||!title||!description||!button)return;
    card.classList.toggle("is-closed",!acceptingOrders);button.disabled=storeToggleSaving;
    title.textContent=acceptingOrders?"Store is accepting orders":"Store is paused";
    description.textContent=acceptingOrders?"Customers can browse and place new orders.":"Customers see a pause message and can’t place new orders.";
    button.textContent=storeToggleSaving?"Saving…":(acceptingOrders?"Pause new orders":"Reopen store");
  }
  async function unlock(key){
    ownerKey=key;errorTarget.textContent="Checking access…";
    try{
      const [ordersData,productsData,deliveryData,reviewsData,storeData]=await Promise.all([adminRequest("/api/admin/orders"),adminRequest("/api/admin/products"),adminRequest("/api/admin/delivery-options"),adminRequest("/api/admin/reviews"),adminRequest("/api/admin/store-status")]);
      sessionStorage.setItem(keyName,ownerKey);orders=ordersData.orders||[];statuses=ordersData.statuses||[];products=productsData.products||[];deliveryOptions=deliveryData.options||[];reviews=reviewsData.reviews||[];
      acceptingOrders=storeData.acceptingOrders!==false;
      gate.hidden=true;dashboard.hidden=false;fillStatusOptions();paintOrders();paintProducts();paintReviews();paintDeliveryOptions();setTab("orders");
      paintStoreControl();
      const notice=document.querySelector("#ownerEmailNotice p"),channels=[];
      channels.push(ordersData.emailAlertsConfigured?"New orders and customer reviews also send an owner email.":"Order and review email alerts are off until Resend, a verified sender, and the owner email are configured.");
      channels.push(ordersData.smsAlertsConfigured?"SMS alerts are active.":"SMS alerts are off until Twilio credentials are added.");
      channels.push("All saved orders remain in this dashboard.");notice.textContent=channels.join(" ");
      clearInterval(refreshTimer);refreshTimer=setInterval(()=>{if(document.visibilityState==="visible"){loadOrders(false);loadStoreStatus(false);}},15000);
    }catch(error){ownerKey="";sessionStorage.removeItem(keyName);showGate(error.status===401?"Sign in to the configured owner email first. Sending you to sign in…":error.message);if(error.status===401){sessionStorage.setItem("buyfarm_return","admin.html");location.replace("login.html");}else document.getElementById("ownerKey").focus();}
  }
  async function loadOrders(showMessage=true){
    try{const result=await adminRequest("/api/admin/orders");orders=result.orders||[];statuses=result.statuses||statuses;fillStatusOptions();paintOrders();}
    catch(error){if(error.status===401||error.status===403){showGate(error.message);clearInterval(refreshTimer);}else if(showMessage)notify(error.message);}
  }
  async function loadStoreStatus(showMessage=true){
    try{const result=await adminRequest("/api/admin/store-status");acceptingOrders=result.acceptingOrders!==false;paintStoreControl();}
    catch(error){if(error.status===401||error.status===403){showGate(error.message);clearInterval(refreshTimer);}else if(showMessage)notify(error.message);}
  }
  function printInvoice(order){
    const delivery=order.delivery||{},items=Array.isArray(order.items)?order.items:[],subtotal=items.reduce((sum,item)=>sum+(Number(item.price)||0)*(Number(item.quantity)||0),0);
    const rows=items.map(item=>`<tr><td>${escapeHtml(item.name)}</td><td>${Number(item.quantity)||0}</td><td>${money(Number(item.price)||0)}</td><td>${money((Number(item.price)||0)*(Number(item.quantity)||0))}</td></tr>`).join("");
    const popup=window.open("","_blank");if(!popup){notify("Allow pop-ups to print the customer bill.");return;}
    popup.document.open();popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>BuyFarm bill ${escapeHtml(String(order.id).slice(0,8).toUpperCase())}</title><style>body{font:15px Arial,sans-serif;color:#1b3c28;margin:36px auto;max-width:760px;padding:0 20px}header{display:flex;justify-content:space-between;border-bottom:2px solid #2f7c4e;padding-bottom:16px}h1{font-size:28px;margin:0 0 4px}h2{font-size:17px;margin:26px 0 10px}p{line-height:1.55;margin:4px 0}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{text-align:left;padding:10px;border-bottom:1px solid #dbe6da}th{background:#f0f6ee}td:nth-child(n+2),th:nth-child(n+2){text-align:right}.total{text-align:right;margin-top:22px}.total p{font-size:14px}.total strong{font-size:22px}@media print{button{display:none}body{margin:0 auto;padding:0}}</style></head><body><header><div><h1>BuyFarm</h1><p>Customer order bill</p></div><div><strong>Order ${escapeHtml(String(order.id).slice(0,8).toUpperCase())}</strong><p>${escapeHtml(dateText(order.created_at))}</p></div></header><h2>Deliver to</h2><p><strong>${escapeHtml(delivery.name||order.customer_name||"")}</strong></p><p>${escapeHtml(delivery.phone||"")}</p><p>${escapeHtml(delivery.address||"")}${delivery.pincode?`, ${escapeHtml(delivery.pincode)}`:""}</p><h2>Items</h2><table><thead><tr><th>Product</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table><div class="total"><p>Items: ${money(subtotal)}</p><p>${escapeHtml(delivery.speed||"Delivery")} fee: ${money(Number(delivery.deliveryFee)||0)}</p><strong>Total: ${money(order.total)}</strong><p>Payment: Cash on delivery</p></div><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250));</script></body></html>`);popup.document.close();
  }
  function makeOrderCard(order){
    const card=node("article","owner-order-card"),head=node("div","owner-order-head"),summary=node("div","owner-order-summary");
    summary.append(node("span","owner-order-ref",`ORDER ${String(order.id).slice(0,8).toUpperCase()}`),node("h3","",order.customer_name||"BuyFarm customer"),node("p","owner-customer-email",order.customer_email||""));head.append(summary);
    const total=node("div","owner-order-total");total.append(node("strong","",money(order.total)),node("span","",dateText(order.created_at)));head.append(total);
    const print=node("button","button secondary owner-print-button","Print bill");print.type="button";print.addEventListener("click",()=>printInvoice(order));head.append(print);card.append(head);
    const grid=node("div","owner-order-details"),basket=node("section","owner-detail-panel");basket.append(node("h4","","Basket"));
    const list=node("ul","owner-items");(Array.isArray(order.items)?order.items:[]).forEach(item=>list.append(node("li","",`${item.name} × ${item.quantity} · ${money((Number(item.price)||0)*(Number(item.quantity)||0))}`)));basket.append(list,node("small","owner-payment",`Payment · ${order.payment_method}`));grid.append(basket);
    const delivery=order.delivery||{},address=node("section","owner-detail-panel");address.append(node("h4","","Delivery"),node("p","",delivery.name||"Name not provided"),node("p","",delivery.phone||"Phone not provided"),node("p","",`${delivery.address||"Address not provided"}${delivery.pincode?` · ${delivery.pincode}`:""}`),node("p","owner-payment",`${delivery.speed||"Standard"} · ${delivery.eta||"Estimate not set"} · ${delivery.deliveryFee?money(delivery.deliveryFee):"Free"}`));grid.append(address);card.append(grid);
    const actions=node("form","owner-status-form"),label=node("label","","Order status"),select=document.createElement("select");statuses.forEach(status=>select.add(new Option(status,status)));select.value=order.status;label.append(select);actions.append(label);
    const save=node("button","button primary","Save status");save.type="submit";actions.append(save);
    actions.addEventListener("submit",async event=>{event.preventDefault();save.disabled=true;save.textContent="Saving…";try{await adminRequest(`/api/admin/orders/${encodeURIComponent(order.id)}`,{method:"PATCH",body:JSON.stringify({status:select.value})});notify("Order status updated");await loadOrders(false);}catch(error){notify(error.message);save.disabled=false;save.textContent="Save status";}});
    card.append(actions);return card;
  }
  function paintOrders(){
    const pending=orders.filter(order=>["Placed","Confirmed"].includes(order.status)).length;
    document.getElementById("ownerOrderCount").textContent=orders.length.toLocaleString("en-IN");document.getElementById("ownerPendingCount").textContent=pending.toLocaleString("en-IN");document.getElementById("ownerOrderValue").textContent=money(orders.reduce((sum,order)=>sum+Number(order.total||0),0));document.getElementById("ownerTabOrderCount").textContent=String(pending);
    const query=searchInput.value.trim().toLowerCase(),filter=statusFilter.value;
    const visible=orders.filter(order=>{if(filter!=="all"&&order.status!==filter)return false;const delivery=order.delivery||{},haystack=[order.id,order.customer_name,order.customer_email,...(Array.isArray(order.items)?order.items.map(item=>item.name):[]),delivery.address,delivery.phone].join(" ").toLowerCase();return haystack.includes(query);});
    orderList.replaceChildren();if(!visible.length){const empty=node("div","owner-empty");empty.append(node("span","",orders.length?"⌕":"🌱"),node("h3","",orders.length?"No orders match those filters":"Your first order will show up here"),node("p","",orders.length?"Try another search or status.":"New customer orders are stored here. You can update delivery progress and print bills."));orderList.append(empty);return;}
    visible.forEach(order=>orderList.append(makeOrderCard(order)));
  }
  async function loadProducts(showMessage=true){
    try{products=(await adminRequest("/api/admin/products")).products||[];paintProducts();}
    catch(error){if(showMessage)notify(error.message);}
  }
  function paintProducts(){
    const target=document.getElementById("ownerProductsList");target.replaceChildren();
    if(!products.length){target.append(node("div","owner-empty","No products in the catalogue yet."));return;}
    products.forEach(product=>{
      const card=node("article","owner-product-card"),head=node("div","owner-product-head"),photo=node("img","owner-product-thumb");photo.src=product.image||`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="90"><rect width="100%" height="100%" fill="#edf6ef"/><text x="50%" y="60%" text-anchor="middle" font-size="42">🌱</text></svg>`)}`;photo.alt="";photo.loading="lazy";head.append(photo,node("div","owner-product-name",product.name),node("span","owner-product-state",product.active?"Visible":"Hidden"));card.append(head);
      const form=node("form","owner-product-form");form.dataset.productId=String(product.id);
      const priceLabel=node("label","","Price (₹)");const price=document.createElement("input");price.type="number";price.name="price";price.min="0";price.max="1000000";price.step="1";price.required=true;price.value=String(product.price);priceLabel.append(price);
      const checks=node("div","owner-product-toggles");for(const [key,labelText,checked] of [["featured","Trending on storefront",product.featured],["active","Available to buy",product.active]]){const label=node("label","owner-switch-row");const input=document.createElement("input");input.type="checkbox";input.name=key;input.checked=Boolean(checked);label.append(input,node("span","",labelText));checks.append(label);}
      const save=node("button","button primary","Save product");save.type="submit";form.append(priceLabel,checks,save);form.addEventListener("submit",async event=>{event.preventDefault();save.disabled=true;save.textContent="Saving…";try{const data=await adminRequest(`/api/admin/products/${product.id}`,{method:"PATCH",body:JSON.stringify({price:Number(price.value),featured:form.elements.featured.checked,active:form.elements.active.checked})});products=products.map(item=>item.id===product.id?data.product:item);paintProducts();notify(`${product.name} updated`);}catch(error){notify(error.message);save.disabled=false;save.textContent="Save product";}});card.append(form);
      const remove=node("button","button owner-delete-button","Delete permanently");remove.type="button";remove.addEventListener("click",async()=>{if(!window.confirm(`Permanently delete ${product.name}? It will disappear from the shop and wishlist. Past order records will remain.`))return;remove.disabled=true;remove.textContent="Deleting…";try{await adminRequest(`/api/admin/products/${product.id}`,{method:"DELETE"});products=products.filter(item=>item.id!==product.id);paintProducts();notify(`${product.name} permanently deleted`);}catch(error){notify(error.message);remove.disabled=false;remove.textContent="Delete permanently";}});card.append(remove);target.append(card);
    });
  }
  function paintReviews(){
    const target=document.getElementById("ownerReviewsList");if(!target)return;target.replaceChildren();document.getElementById("ownerTabReviewCount").textContent=String(reviews.length);
    if(!reviews.length){const empty=node("div","owner-empty");empty.append(node("span","","⭐"),node("h3","","No reviews yet"),node("p","","Customer ratings and comments will show here after they review a product."));target.append(empty);return;}
    reviews.forEach(review=>{
      const card=node("article","owner-review-card"),heading=node("div","owner-review-heading"),title=review.order_id?`Order ${String(review.order_id).slice(0,8).toUpperCase()} review`:review.product_name||"Product review";
      heading.append(node("div","",title),node("time","owner-review-date",dateText(review.created_at)));card.append(heading);
      const ratingList=node("ul","owner-review-rating-list");
      (review.ratings||[]).forEach(rating=>{const value=Number(rating.rating)||0;ratingList.append(node("li","owner-review-rating-row",`${rating.product_name||"Product"} · ${"★".repeat(value)}${"☆".repeat(5-value)} · ${value}/5`));});
      if(ratingList.children.length)card.append(ratingList);
      card.append(node("p","owner-review-comment",review.comment||"Rating only — no written comment."),node("p","owner-review-customer",`${review.customer_name||"Customer"} · ${review.customer_email||""}`));
      if(review.order_id)card.append(node("p","owner-review-order",`Verified delivered order · ${String(review.order_id).slice(0,8).toUpperCase()}`));
      target.append(card);
    });
  }
  async function loadReviews(showMessage=true){try{reviews=(await adminRequest("/api/admin/reviews")).reviews||[];paintReviews();}catch(error){if(showMessage)notify(error.message);}}
  async function loadDeliveryOptions(showMessage=true){try{deliveryOptions=(await adminRequest("/api/admin/delivery-options")).options||[];paintDeliveryOptions();}catch(error){if(showMessage)notify(error.message);}}
  function paintDeliveryOptions(){
    const target=document.getElementById("ownerDeliveryOptions");target.replaceChildren();
    deliveryOptions.forEach(option=>{
      const card=node("article","owner-delivery-card"),form=node("form","owner-delivery-form");form.dataset.deliveryId=option.id;card.append(node("h3","",`${option.label} delivery`),node("p","owner-muted",`Customers currently see ${option.fee?money(option.fee):"Free"} · ${option.eta}.`));
      const feeLabel=node("label","","Fee (₹)"),fee=document.createElement("input");fee.type="number";fee.name="fee";fee.min="0";fee.max="100000";fee.step="1";fee.required=true;fee.value=String(option.fee);feeLabel.append(fee);
      const etaLabel=node("label","","Estimated delivery time"),eta=document.createElement("input");eta.type="text";eta.name="eta";eta.minLength=2;eta.maxLength=60;eta.required=true;eta.value=option.eta;eta.placeholder="For example, 3–5 days";etaLabel.append(eta);
      const enabledLabel=node("label","owner-switch-row"),enabled=document.createElement("input");enabled.type="checkbox";enabled.name="enabled";enabled.checked=Boolean(option.enabled);enabledLabel.append(enabled,node("span","","Offer this delivery option"));
      const save=node("button","button primary","Save delivery option");save.type="submit";form.append(feeLabel,etaLabel,enabledLabel,save);form.addEventListener("submit",async event=>{event.preventDefault();save.disabled=true;save.textContent="Saving…";try{const result=await adminRequest(`/api/admin/delivery-options/${option.id}`,{method:"PATCH",body:JSON.stringify({fee:Number(fee.value),eta:eta.value,enabled:enabled.checked})});deliveryOptions=deliveryOptions.map(item=>item.id===option.id?result.option:item);paintDeliveryOptions();notify(`${option.label} delivery updated`);}catch(error){notify(error.message);save.disabled=false;save.textContent="Save delivery option";}});card.append(form);target.append(card);
    });
  }

  const productCreateForm=document.getElementById("ownerProductCreateForm"),createStatus=document.getElementById("ownerProductCreateStatus"),imageInput=productCreateForm.elements.namedItem("image");
  imageInput.addEventListener("change",()=>{
    const file=imageInput.files[0],wrap=document.getElementById("ownerImagePreviewWrap"),preview=document.getElementById("ownerImagePreview");
    if(!file){wrap.hidden=true;preview.removeAttribute("src");return;}
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>2.5*1024*1024){imageInput.value="";wrap.hidden=true;createStatus.textContent="Choose a JPEG, PNG or WebP image up to 2.5 MB.";return;}
    createStatus.textContent="";preview.src=URL.createObjectURL(file);wrap.hidden=false;
  });
  productCreateForm.addEventListener("submit",async event=>{
    event.preventDefault();const file=imageInput.files[0];
    if(!file){createStatus.textContent="Choose a cover image before adding this product.";imageInput.focus();return;}
    if(file.size>2.5*1024*1024){createStatus.textContent="Product images must be 2.5 MB or smaller.";return;}
    const submit=productCreateForm.querySelector('[type="submit"]');submit.disabled=true;submit.textContent="Adding product…";createStatus.textContent="Uploading the cover image and saving the product…";
    try{
      const imageData=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error("The cover image could not be read."));reader.onload=()=>resolve(reader.result);reader.readAsDataURL(file);});
      const formData=new FormData(productCreateForm),result=await adminRequest("/api/admin/products",{method:"POST",body:JSON.stringify({name:formData.get("name"),category:formData.get("category"),unit:formData.get("unit"),price:Number(formData.get("price")),featured:formData.has("featured"),imageData})});
      products.push(result.product);paintProducts();productCreateForm.reset();document.getElementById("ownerImagePreviewWrap").hidden=true;document.getElementById("ownerImagePreview").removeAttribute("src");createStatus.textContent="Product added to the shop.";notify(`${result.product.name} added to the shop`);
    }catch(error){createStatus.textContent=error.message;}
    finally{submit.disabled=false;submit.textContent="Add product";}
  });

  form.addEventListener("submit",event=>{event.preventDefault();const key=String(new FormData(form).get("key")||"").trim();if(key.length<32){errorTarget.textContent="Owner access keys must be at least 32 characters.";return;}unlock(key);});
  document.getElementById("refreshOwnerOrders").addEventListener("click",async event=>{const button=event.currentTarget;button.disabled=true;await loadOrders();button.disabled=false;});
  document.getElementById("refreshOwnerProducts").addEventListener("click",()=>loadProducts());
  document.getElementById("refreshOwnerReviews").addEventListener("click",()=>loadReviews());
  document.getElementById("refreshDeliveryOptions").addEventListener("click",()=>loadDeliveryOptions());
  document.getElementById("ownerStoreToggle").addEventListener("click",async event=>{
    const next=!acceptingOrders;storeToggleSaving=true;paintStoreControl();
    try{const result=await adminRequest("/api/admin/store-status",{method:"PATCH",body:JSON.stringify({acceptingOrders:next})});acceptingOrders=result.acceptingOrders!==false;notify(acceptingOrders?"Store reopened. Customers can place orders again.":"Store paused. New orders are blocked.");}
    catch(error){notify(error.message);paintStoreControl();}
    finally{storeToggleSaving=false;paintStoreControl();}
  });
  document.querySelectorAll("[data-owner-tab]").forEach(button=>button.addEventListener("click",()=>{setTab(button.dataset.ownerTab);if(button.dataset.ownerTab==="reviews")loadReviews(false);}));
  statusFilter.addEventListener("change",paintOrders);searchInput.addEventListener("input",paintOrders);
  if(ownerKey)unlock(ownerKey);
})();
