include $(TOPDIR)/rules.mk

# Standard LuCI variables following luci.mk conventions
LUCI_NAME:=luci-theme-orion
LUCI_TYPE:=theme
LUCI_BASENAME:=orion
LUCI_TITLE:=Orion Theme
LUCI_DEPENDS:=+luci-base
LUCI_PKGARCH:=all

# Package information
PKG_NAME:=$(LUCI_NAME)
ORION_VERSION:=$(strip $(shell cat VERSION))
PKG_VERSION:=$(shell printf '%s\n' '$(ORION_VERSION)' | sed -E 's/-(alpha|beta|rc)\.([0-9]+)$$/_\1\2/')
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0

include $(INCLUDE_DIR)/package.mk

define Package/$(PKG_NAME)
	SECTION:=luci
	CATEGORY:=LuCI
	SUBMENU:=4. Themes
	TITLE:=$(LUCI_TITLE)
	URL:=https://github.com/CoolLoong/luci-theme-orion
	DEPENDS:=$(LUCI_DEPENDS)
	PKGARCH:=$(LUCI_PKGARCH)
	MAINTAINER:=CoolLoong
endef

define Package/$(PKG_NAME)/description
	Modern LuCI theme with Tailwind CSS and Vite
endef

define Package/$(PKG_NAME)/conffiles
/etc/config/orion
endef

define Build/Prepare
	$(call Build/Prepare/Default)
	$(CP) ./package.json ./bun.lock $(PKG_BUILD_DIR)/
	$(CP) ./vite.config.ts $(PKG_BUILD_DIR)/
	$(CP) ./tailwind.config.js $(PKG_BUILD_DIR)/
	$(CP) -r ./src $(PKG_BUILD_DIR)/
	$(CP) -r ./public $(PKG_BUILD_DIR)/
	$(CP) -r ./scripts $(PKG_BUILD_DIR)/
	$(CP) -r ./ucode $(PKG_BUILD_DIR)/
	$(SED) 's/@ORION_VERSION@/$(ORION_VERSION)/g' $(PKG_BUILD_DIR)/ucode/template/themes/orion/*.ut
	$(CP) -r ./root $(PKG_BUILD_DIR)/
endef

define Build/Configure
endef

define Build/Compile
	cd $(PKG_BUILD_DIR) && bun install --frozen-lockfile && bun run build
endef

define Package/$(PKG_NAME)/install
	$(INSTALL_DIR) $(1)/etc/uci-defaults
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/root/etc/uci-defaults/30_luci-theme-orion $(1)/etc/uci-defaults/

	$(INSTALL_DIR) $(1)/etc/config
	$(INSTALL_CONF) $(PKG_BUILD_DIR)/root/etc/config/orion $(1)/etc/config/

	$(INSTALL_DIR) $(1)/www/luci-static/$(LUCI_BASENAME)
	$(CP) $(PKG_BUILD_DIR)/htdocs/luci-static/$(LUCI_BASENAME)/. $(1)/www/luci-static/$(LUCI_BASENAME)/

	$(INSTALL_DIR) $(1)/www/luci-static/resources/view/orion
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/htdocs/luci-static/resources/menu-orion.js $(1)/www/luci-static/resources/
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/ucode/view/orion/*.js $(1)/www/luci-static/resources/view/orion/

	$(INSTALL_DIR) $(1)/usr/share/ucode/luci/template/themes/$(LUCI_BASENAME)
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/ucode/template/themes/$(LUCI_BASENAME)/*.ut $(1)/usr/share/ucode/luci/template/themes/$(LUCI_BASENAME)/

	$(INSTALL_DIR) $(1)/usr/share/luci/menu.d
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/root/usr/share/luci/menu.d/luci-theme-$(LUCI_BASENAME).json $(1)/usr/share/luci/menu.d/

	$(INSTALL_DIR) $(1)/usr/share/rpcd/acl.d
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/root/usr/share/rpcd/acl.d/luci-theme-$(LUCI_BASENAME).json $(1)/usr/share/rpcd/acl.d/
endef

define Package/$(PKG_NAME)/postrm
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	uci -q delete luci.themes.$(LUCI_BASENAME)
	[ "$$(uci -q get luci.main.mediaurlbase)" = '/luci-static/$(LUCI_BASENAME)' ] && \
		uci -q set luci.main.mediaurlbase=/luci-static/bootstrap
	uci commit luci
}
exit 0
endef

$(eval $(call BuildPackage,$(PKG_NAME)))
