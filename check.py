import os
p = 'experiments/source-mapping/fixture/src/components/ProductCard.tsx'
with open(p, 'r') as f: old = f.readlines()
new = [l.replace('<img className="product-image" src={image} />', '<img className="product-image" src={image} alt={title} />') for l in old]
print('UNCHANGED:', old == new)
