/*
 * 饿了么支付宝小程序去广告（Loon 版）
 * 原逻辑：zirawell/R-Store Res/Scripts/AntiAd/eleme.js（删首页悬浮模板）
 * 合并：微信合集 Body Rewrite 的 wechat_miniapp_scene_card_template 字段改名、
 *       支付宝合集 Body Rewrite 的 orderDetailCdpTriggerInfo 字段改名。
 * 改名等价于上游 Surge Body Rewrite 的文本替换，字段改名后客户端不再识别该推广位。
 */
(function () {
  var body = $response && $response.body;
  if (!body) { $done({}); return; }
  var url = ($request && $request.url) || "";
  try {
    if (url.indexOf("mtop.alsc.eleme.order.detail.miniapp.build") !== -1) {
      body = body.split("orderDetailCdpTriggerInfo").join("zirawellOrderDetailCdpTriggerInfo");
      $done({ body: body });
      return;
    }
    body = body.split("wechat_miniapp_scene_card_template").join("zirawell_scene_card_template");
    var obj = JSON.parse(body);
    if (url.indexOf("mtop.alsc.eleme.miniapp.homepage") !== -1) {
      var d = obj && obj.data && obj.data.data;
      if (d) {
        delete d.miniapp_suspension_template;
        delete d.frontend_suspension_template;
      }
    }
    $done({ body: JSON.stringify(obj) });
  } catch (e) {
    $done({ body: body });
  }
})();
