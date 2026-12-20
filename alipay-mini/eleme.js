/*
 * 饿了么支付宝小程序去广告（Loon 原生脚本）
 * 首页：删除悬浮模板与场景卡片推广位
 * 订单详情：移除推广触发字段
 */
(function () {
  var body = $response && $response.body;
  if (!body) { $done({}); return; }
  var url = ($request && $request.url) || "";
  try {
    if (url.indexOf("mtop.alsc.eleme.order.detail.miniapp.build") !== -1) {
      body = body.split("orderDetailCdpTriggerInfo").join("removedOrderDetailCdpTriggerInfo");
      $done({ body: body });
      return;
    }
    body = body.split("wechat_miniapp_scene_card_template").join("removed_scene_card_template");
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
