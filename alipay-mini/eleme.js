/*
 * 饿了么支付宝小程序去广告（Loon 原生脚本）
 * 首页：删除悬浮模板与场景卡片推广位
 * 订单详情：移除推广触发字段
 * 原则：只改命中的推广字段；无命中或解析失败时原样返回，不重写全文。
 */
(function () {
  var body, url;
  try {
    body = $response && $response.body;
    url = ($request && $request.url) || "";
  } catch (e) {
    $done({});
    return;
  }
  if (!body) { $done({}); return; }
  try {
    if (url.indexOf("mtop.alsc.eleme.order.detail.miniapp.build") !== -1) {
      if (body.indexOf("orderDetailCdpTriggerInfo") === -1) { $done({}); return; }
      $done({ body: body.split("orderDetailCdpTriggerInfo").join("removedOrderDetailCdpTriggerInfo") });
      return;
    }
    var changed = false;
    ["wechat_miniapp_scene_card_template", "alipay_miniapp_scene_card_template"].forEach(function (key) {
      if (body.indexOf(key) !== -1) {
        body = body.split(key).join("removed_scene_card_template");
        changed = true;
      }
    });
    if (url.indexOf("mtop.alsc.eleme.miniapp.homepage") !== -1 &&
        (body.indexOf("miniapp_suspension_template") !== -1 ||
         body.indexOf("frontend_suspension_template") !== -1)) {
      var obj = JSON.parse(body);
      var d = obj && obj.data && obj.data.data;
      if (d) {
        if ("miniapp_suspension_template" in d) { delete d.miniapp_suspension_template; changed = true; }
        if ("frontend_suspension_template" in d) { delete d.frontend_suspension_template; changed = true; }
        if (changed) { $done({ body: JSON.stringify(obj) }); return; }
      }
    }
    $done(changed ? { body: body } : {});
  } catch (e) {
    $done({});
  }
})();
