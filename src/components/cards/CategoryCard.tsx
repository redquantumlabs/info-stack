import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MoreVertical, Star } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { Category } from '../../types';
import { DynamicIcon } from '../common/DynamicIcon';

interface CategoryCardProps {
  category: Category;
  onPress: () => void;
  onMenuPress: () => void;
  compact?: boolean;
}

export function CategoryCard({
  category,
  onPress,
  onMenuPress,
  compact = false,
}: CategoryCardProps) {
  const { theme } = useTheme();
  const count = category.itemCount ?? 0;
  const directFields = category.directFieldCount ?? 0;
  const badgeLabel =
    directFields > 0 && count > 0
      ? `${count} items • ${directFields} fields`
      : directFields > 0
        ? `${directFields} ${directFields === 1 ? 'field' : 'fields'}`
        : `${count} ${count === 1 ? 'item' : 'items'}`;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onMenuPress}
      android_ripple={{ color: theme.colors.primarySoft }}
      style={({ pressed }) => [
        styles.card,
        compact ? styles.cardFull : styles.cardGrid,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.lg,
          opacity: pressed ? 0.94 : 1,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: `${category.color}1F` },
          ]}
        >
          <DynamicIcon name={category.icon} size={22} color={category.color} />
        </View>
        <View style={styles.topActions}>
          {category.isFavorite ? (
            <Star
              size={14}
              color="#F59E0B"
              fill="#F59E0B"
              style={styles.star}
            />
          ) : null}
          <Pressable
            onPress={onMenuPress}
            hitSlop={10}
            style={styles.menuBtn}
          >
            <MoreVertical size={18} color={theme.colors.textMuted} />
          </Pressable>
        </View>
      </View>

      <Text
        style={[styles.name, { color: theme.colors.text }]}
        numberOfLines={1}
      >
        {category.name}
      </Text>

      {category.description ? (
        <Text
          style={[styles.desc, { color: theme.colors.textSecondary }]}
          numberOfLines={compact ? 1 : 2}
        >
          {category.description}
        </Text>
      ) : (
        <View style={styles.descSpacer} />
      )}

      <View style={styles.footer}>
        <View
          style={[
            styles.badge,
            { backgroundColor: `${category.color}16` },
          ]}
        >
          <Text style={[styles.badgeText, { color: category.color }]}>
            {badgeLabel}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    padding: 14,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
  },
  cardGrid: {
    flex: 1,
    minHeight: 148,
    justifyContent: 'space-between',
  },
  cardFull: {
    width: '100%',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  star: {
    marginRight: 2,
  },
  menuBtn: {
    padding: 4,
    borderRadius: 8,
  },
  name: {
    fontSize: 15.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  desc: {
    fontSize: 12.5,
    lineHeight: 17,
    marginBottom: 10,
  },
  descSpacer: {
    height: 10,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});
